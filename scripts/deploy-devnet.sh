#!/usr/bin/env bash
set -euo pipefail

echo "=== Ticker Clash: Solana Devnet Build, Test & Deploy ==="

echo "[1/5] Running Rust unit tests..."
cargo test

echo "[2/5] Setting Solana cluster to Devnet..."
solana config set --url https://api.devnet.solana.com

if [ ! -f "$HOME/.config/solana/id.json" ]; then
  echo "Generating new Solana deployer keypair..."
  solana-keygen new --no-bip39-passphrase -o "$HOME/.config/solana/id.json"
fi

echo "Deployer wallet: $(solana address)"
echo "Current balance: $(solana balance)"

echo "[3/5] Building Anchor BPF program..."
anchor build

echo "[4/5] Syncing Program ID into lib.rs and Anchor.toml..."
anchor keys sync
anchor build

echo "[5/5] Deploying to Solana Devnet..."
anchor deploy --provider.cluster devnet

PROGRAM_ID=$(solana address -k target/deploy/ticker_clash-keypair.json)
echo ""
echo "=========================================================="
echo "DEPLOYED SUCCESSFULLY!"
echo "Program ID: $PROGRAM_ID"
echo "Add this line to app/.env.local:"
echo "NEXT_PUBLIC_PROGRAM_ID=$PROGRAM_ID"
echo "=========================================================="
