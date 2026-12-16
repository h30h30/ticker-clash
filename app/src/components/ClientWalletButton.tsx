"use client";

import React, { useEffect, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

/**
 * Renders WalletMultiButton strictly after client mount to prevent Next.js SSR
 * hydration mismatches caused by Wallet Standard icon (`<i>`) injection.
 */
export function ClientWalletButton() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        type="button"
        disabled
        className="h-[34px] px-3.5 rounded-lg brass-plate text-walnut-950 font-bold text-xs uppercase tracking-wider opacity-85 border border-yellow-100/50"
      >
        Select Wallet
      </button>
    );
  }

  return <WalletMultiButton />;
}
