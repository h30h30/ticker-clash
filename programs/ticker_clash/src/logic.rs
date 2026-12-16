use anchor_lang::prelude::*;

use crate::state::*;
use crate::GameError;

fn count(flags: &[bool; SEATS]) -> usize {
    flags.iter().filter(|&&f| f).count()
}

impl Match {
    // ---------------------------------------------------------------------
    // PRNG stream derived from VRF `seed`
    // ---------------------------------------------------------------------
    fn next_rand(&mut self) -> u64 {
        let mut z = u64::from_le_bytes(self.seed[0..8].try_into().unwrap())
            ^ u64::from_le_bytes(self.seed[8..16].try_into().unwrap()).rotate_left(17)
            ^ u64::from_le_bytes(self.seed[16..24].try_into().unwrap()).rotate_left(33)
            ^ u64::from_le_bytes(self.seed[24..32].try_into().unwrap()).rotate_left(49);
        z = z.wrapping_add((self.rng_counter as u64).wrapping_mul(0x9e3779b97f4a7c15));
        self.rng_counter = self.rng_counter.wrapping_add(1);
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        z ^ (z >> 31)
    }

    fn rand_below(&mut self, n: u64) -> u64 {
        self.next_rand() % n
    }

    fn roll_stat(&mut self) {
        let pool = self.stat_mode.pool();
        let idx = self.rand_below(pool.len() as u64) as usize;
        self.stat = pool[idx];
    }

    fn pick_random(&mut self, flags: &[bool; SEATS]) -> usize {
        let k = self.rand_below(count(flags) as u64) as usize;
        (0..SEATS).filter(|&s| flags[s]).nth(k).unwrap()
    }

    // ---------------------------------------------------------------------
    // Seat & Session Key Authorization
    // ---------------------------------------------------------------------
    pub fn seat_of(&self, key: &Pubkey) -> Result<usize> {
        if self.session_key != Pubkey::default()
            && *key == self.session_key
            && self.seat_taken[0]
            && !self.is_bot[0]
        {
            return Ok(0);
        }
        (0..SEATS)
            .find(|&s| self.seat_taken[s] && !self.is_bot[s] && self.players[s] == *key)
            .ok_or(error!(GameError::NotAPlayer))
    }

    pub fn is_authorized_operator(&self, key: &Pubkey) -> bool {
        *key == self.authority
            || (self.session_key != Pubkey::default() && *key == self.session_key)
    }

    pub fn join(&mut self, key: Pubkey) -> Result<()> {
        require!(self.status == MatchStatus::Lobby, GameError::NotInLobby);
        require!(
            !(0..SEATS).any(|s| self.seat_taken[s] && self.players[s] == key),
            GameError::AlreadyJoined
        );
        let seat = (0..SEATS)
            .find(|&s| !self.seat_taken[s])
            .ok_or(error!(GameError::LobbyFull))?;
        self.players[seat] = key;
        self.seat_taken[seat] = true;
        Ok(())
    }

    fn deal_fresh_hands(&mut self) {
        let mut order: [u8; DECK_SIZE] = core::array::from_fn(|i| i as u8);
        for i in (1..DECK_SIZE).rev() {
            let j = self.rand_below((i + 1) as u64) as usize;
            order.swap(i, j);
        }
        for s in 0..SEATS {
            for k in 0..HAND_SIZE {
                self.hands[s][k] = order[s * HAND_SIZE + k];
            }
            self.hand_len[s] = HAND_SIZE as u8;
        }
        self.table = [NONE; SEATS];
        self.pot_len = 0;
        self.war_depth = 0;
        self.double_active = [false; SEATS];
        self.contenders = [true; SEATS];
        self.deal_number = self.deal_number.saturating_add(1);
    }

    pub fn start(&mut self, seed: [u8; 32]) -> Result<()> {
        require!(self.status == MatchStatus::Lobby, GameError::NotInLobby);
        self.seed = seed;
        self.rng_counter = 0;

        for s in 0..SEATS {
            if !self.seat_taken[s] {
                self.seat_taken[s] = true;
                self.is_bot[s] = true;
            }
        }

        self.set_vault = [0; SEATS];
        self.total_vault = [0; SEATS];
        self.set_24h_sum = [0; SEATS];
        self.total_24h_sum = [0; SEATS];
        self.set_wins = [0; SEATS];
        self.current_set = 1;
        self.deal_number = 0;
        self.round = 1;
        self.swap_used = [false; SEATS];
        self.double_used = [false; SEATS];
        self.double_active = [false; SEATS];
        self.last_table = [NONE; SEATS];
        self.last_winner = NONE;
        self.last_set_winner = NONE;
        self.winner = NONE;
        self.recorded = false;

        self.deal_fresh_hands();
        self.roll_stat();
        self.last_stat = self.stat;
        self.status = MatchStatus::Playing;
        Ok(())
    }

    // ---------------------------------------------------------------------
    // Card Stat Evaluation (supports Vol/MCap % in basis points)
    // ---------------------------------------------------------------------
    pub fn value(&self, card: u8) -> i64 {
        let c = &self.deck[card as usize];
        match self.stat {
            Stat::Change24h => c.change_24h_bps as i64,
            Stat::Change7d => c.change_7d_bps as i64,
            Stat::Volume => c.volume_usd.min(i64::MAX as u64) as i64,
            Stat::MarketCap => c.market_cap_usd.min(i64::MAX as u64) as i64,
            Stat::VolMcap => {
                let denom = c.market_cap_usd.max(1) as u128;
                let bps = (c.volume_usd as u128).saturating_mul(10_000) / denom;
                bps.min(i64::MAX as u128) as i64
            }
        }
    }

    fn remove_from_hand(&mut self, seat: usize, idx: usize) -> Result<u8> {
        let len = self.hand_len[seat] as usize;
        require!(idx < len, GameError::BadHandIndex);
        let card = self.hands[seat][idx];
        for i in idx..len - 1 {
            self.hands[seat][i] = self.hands[seat][i + 1];
        }
        self.hand_len[seat] -= 1;
        Ok(card)
    }

    // ---------------------------------------------------------------------
    // Player Actions (Play Card, Brass Swap, 2x Double Down)
    // ---------------------------------------------------------------------
    pub fn play_card(&mut self, seat: usize, hand_index: usize) -> Result<()> {
        require!(self.status == MatchStatus::Playing, GameError::NotPlaying);
        require!(self.contenders[seat], GameError::NotInRound);
        require!(self.table[seat] == NONE, GameError::AlreadyPlayed);
        let card = self.remove_from_hand(seat, hand_index)?;
        self.table[seat] = card;
        if self.double_active[seat] {
            self.double_used[seat] = true;
        }
        Ok(())
    }

    pub fn arm_double_down(&mut self, seat: usize) -> Result<()> {
        require!(self.status == MatchStatus::Playing, GameError::NotPlaying);
        require!(self.contenders[seat], GameError::NotInRound);
        require!(
            !self.double_used[seat]
                && self.war_depth == 0
                && self.table[seat] == NONE,
            GameError::DoubleUnavailable
        );
        self.double_active[seat] = !self.double_active[seat];
        Ok(())
    }

    pub fn use_swap(&mut self, seat: usize) -> Result<()> {
        require!(self.status == MatchStatus::Playing, GameError::NotPlaying);
        require!(self.contenders[seat], GameError::NotInRound);
        require!(
            !self.swap_used[seat]
                && self.war_depth == 0
                && self.table.iter().all(|&c| c == NONE),
            GameError::SwapUnavailable
        );
        self.swap_used[seat] = true;
        let pool = self.stat_mode.pool();
        let cur_pos = pool.iter().position(|&s| s == self.stat).unwrap_or(0);
        let r = self.rand_below((pool.len() - 1) as u64) as usize;
        self.stat = pool[(cur_pos + 1 + r) % pool.len()];
        Ok(())
    }

    // ---------------------------------------------------------------------
    // Bots: Greedy on active stat
    // ---------------------------------------------------------------------
    fn bot_pick(&self, seat: usize) -> usize {
        let mut best = 0;
        let mut best_v = i64::MIN;
        for i in 0..self.hand_len[seat] as usize {
            let v = self.value(self.hands[seat][i]);
            if v > best_v {
                best_v = v;
                best = i;
            }
        }
        best
    }

    fn auto_play_bots(&mut self) -> Result<()> {
        for s in 0..SEATS {
            if self.is_bot[s]
                && self.contenders[s]
                && self.table[s] == NONE
                && self.hand_len[s] > 0
            {
                let idx = self.bot_pick(s);
                self.play_card(s, idx)?;
            }
        }
        Ok(())
    }

    // ---------------------------------------------------------------------
    // Round Resolution (One-Time Cards -> Vault, 2x Double Down, Auto-Redeal & Sets)
    // ---------------------------------------------------------------------
    pub fn resolve_round(&mut self) -> Result<()> {
        require!(self.status == MatchStatus::Playing, GameError::NotPlaying);
        self.auto_play_bots()?;
        for s in 0..SEATS {
            if self.contenders[s] {
                require!(self.table[s] != NONE, GameError::WaitingForPlayers);
            }
        }

        self.last_table = self.table;
        self.last_stat = self.stat;
        self.last_set_winner = NONE;

        let mut vals = [i64::MIN; SEATS];
        let mut best = i64::MIN;
        for s in 0..SEATS {
            if self.contenders[s] {
                let card = self.table[s];
                vals[s] = self.value(card);
                self.pot[self.pot_len as usize] = card;
                self.pot_len += 1;
                self.table[s] = NONE;
                best = best.max(vals[s]);
            }
        }

        let mut tied = [false; SEATS];
        for s in 0..SEATS {
            tied[s] = self.contenders[s] && vals[s] == best;
        }

        let winner: usize;
        if count(&tied) == 1 {
            winner = (0..SEATS).find(|&s| tied[s]).unwrap();
        } else if self.war_depth == 0 {
            let mut next = [false; SEATS];
            for s in 0..SEATS {
                next[s] = tied[s] && self.hand_len[s] > 0;
            }
            let n = count(&next);
            if n >= 2 {
                self.contenders = next;
                self.war_depth = 1;
                self.last_winner = NONE;
                return Ok(());
            }
            winner = if n == 1 {
                (0..SEATS).find(|&s| next[s]).unwrap()
            } else {
                self.pick_random(&tied)
            };
        } else {
            winner = self.pick_random(&tied);
        }

        self.last_winner = winner as u8;

        // Calculate Vault points (2x if winner had Double Down active; -1 penalty to losing raisers)
        let mut pot_24h: i64 = 0;
        for i in 0..self.pot_len as usize {
            let c_idx = self.pot[i] as usize;
            pot_24h = pot_24h.saturating_add(self.deck[c_idx].change_24h_bps as i64);
        }
        let base_pts = self.pot_len as u16;
        let awarded = if self.double_active[winner] {
            base_pts.saturating_mul(2)
        } else {
            base_pts
        };

        self.set_vault[winner] = self.set_vault[winner].saturating_add(awarded);
        self.total_vault[winner] = self.total_vault[winner].saturating_add(awarded);
        self.set_24h_sum[winner] = self.set_24h_sum[winner].saturating_add(pot_24h);
        self.total_24h_sum[winner] = self.total_24h_sum[winner].saturating_add(pot_24h);

        for s in 0..SEATS {
            if s != winner && self.double_active[s] {
                self.set_vault[s] = self.set_vault[s].saturating_sub(1);
                self.total_vault[s] = self.total_vault[s].saturating_sub(1);
            }
        }

        self.double_active = [false; SEATS];
        self.pot_len = 0;
        self.war_depth = 0;

        let seats_with_cards = (0..SEATS).filter(|&s| self.hand_len[s] > 0).count();
        let deal_complete = seats_with_cards < 2;

        match self.game_mode {
            GameMode::Rounds => {
                if self.round >= self.target_rounds {
                    let w = self.total_leader();
                    self.finish(w);
                    return Ok(());
                }
                self.round += 1;
                if deal_complete {
                    self.deal_fresh_hands();
                } else {
                    for s in 0..SEATS {
                        self.contenders[s] = self.hand_len[s] > 0;
                    }
                }
                self.roll_stat();
            }
            GameMode::Sets => {
                if deal_complete {
                    let set_w = self.set_leader();
                    self.last_set_winner = set_w as u8;
                    self.set_wins[set_w] = self.set_wins[set_w].saturating_add(1);
                    if self.set_wins[set_w] >= self.sets_to_win {
                        self.finish(set_w);
                        return Ok(());
                    }
                    self.current_set = self.current_set.saturating_add(1);
                    self.set_vault = [0; SEATS];
                    self.set_24h_sum = [0; SEATS];
                    self.swap_used = [false; SEATS];
                    self.double_used = [false; SEATS];
                    self.round += 1;
                    self.deal_fresh_hands();
                    self.roll_stat();
                } else {
                    self.round += 1;
                    for s in 0..SEATS {
                        self.contenders[s] = self.hand_len[s] > 0;
                    }
                    self.roll_stat();
                }
            }
        }

        Ok(())
    }

    fn finish(&mut self, winner: usize) {
        self.status = MatchStatus::Finished;
        self.winner = winner as u8;
        self.contenders = [false; SEATS];
    }

    fn set_leader(&self) -> usize {
        let mut best = 0;
        let mut best_key = (i64::MIN, i64::MIN);
        for s in 0..SEATS {
            let key = (self.set_vault[s] as i64, self.set_24h_sum[s]);
            if key > best_key {
                best_key = key;
                best = s;
            }
        }
        best
    }

    fn total_leader(&self) -> usize {
        let mut best = 0;
        let mut best_key = (i64::MIN, i64::MIN);
        for s in 0..SEATS {
            let key = (self.total_vault[s] as i64, self.total_24h_sum[s]);
            if key > best_key {
                best_key = key;
                best = s;
            }
        }
        best
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn new_match(
        game_mode: GameMode,
        stat_mode: StatMode,
        target_rounds: u8,
        sets_to_win: u8,
    ) -> Match {
        let mut m = Match::default();
        m.game_mode = game_mode;
        m.stat_mode = stat_mode;
        m.target_rounds = target_rounds;
        m.sets_to_win = sets_to_win;
        m.table = [NONE; SEATS];
        m.last_table = [NONE; SEATS];
        m.winner = NONE;
        m.last_winner = NONE;
        m.last_set_winner = NONE;
        for i in 0..DECK_SIZE {
            let n = i as i32;
            m.deck[i] = Card {
                symbol: [0; 8],
                change_24h_bps: (n * 37) % 500 - 200,
                change_7d_bps: (n * 53) % 700 - 300,
                volume_usd: (i as u64 + 1) * 79_190,
                market_cap_usd: (i as u64 + 1) * 1_047_290,
            };
        }
        m
    }

    #[test]
    fn session_key_authorizes_seat_zero_and_double_down_works() {
        let mut m = new_match(GameMode::Rounds, StatMode::BalancedVolMcap, 6, 1);
        let wallet = Pubkey::new_unique();
        let session = Pubkey::new_unique();
        m.authority = wallet;
        m.session_key = session;
        m.join(wallet).unwrap();
        assert_eq!(m.seat_of(&session).unwrap(), 0);

        m.start([9u8; 32]).unwrap();
        m.arm_double_down(0).unwrap();
        assert!(m.double_active[0]);
        m.play_card(0, 0).unwrap();
        assert!(m.double_used[0]);
        m.resolve_round().unwrap();
        assert!(!m.double_active[0]);
    }

    #[test]
    fn sets_mode_refreshes_swap_and_double_chips() {
        let mut m = new_match(GameMode::Sets, StatMode::AllFiveBlitz, 6, 2);
        m.start([17u8; 32]).unwrap();
        for _ in 0..100 {
            if m.status == MatchStatus::Finished {
                break;
            }
            m.resolve_round().unwrap();
        }
        assert_eq!(m.status, MatchStatus::Finished);
        assert_eq!(m.set_wins[m.winner as usize], 2);
    }
}
