"use client";

import { LogOut, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { baseAccountConnector, coinbaseConnector, discoverInjectedWallets, metaMaskConnector, okxConnector } from "@/lib/wagmi";

function shortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function WalletPanel() {
  const { address, isConnected } = useAccount();
  const { connectAsync, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const [message, setMessage] = useState("");

  const walletButtons = useMemo(
    () => [
      { label: "OKX Wallet", connector: okxConnector },
      { label: "MetaMask", connector: metaMaskConnector },
      { label: "Coinbase Wallet", connector: coinbaseConnector, fallbackConnector: baseAccountConnector }
    ],
    []
  );

  async function connectWallet(label: string, wallet: (typeof walletButtons)[number]) {
    setMessage("");
    try {
      if (label !== "Coinbase Wallet") {
        await discoverInjectedWallets();
      }
      await connectAsync({ connector: wallet.connector });
    } catch (error) {
      if (wallet.fallbackConnector) {
        try {
          await connectAsync({ connector: wallet.fallbackConnector });
          return;
        } catch {
          // Keep the original wallet-specific message below.
        }
      }
      const text = error instanceof Error ? error.message : "Wallet not detected";
      setMessage(text.toLowerCase().includes("provider") || text.toLowerCase().includes("not found") ? `${label}: Wallet not detected` : text);
    }
  }

  if (isConnected && address) {
    return (
      <section className="black-card rounded-lg bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-[#6f6256]">Connected wallet</p>
            <p className="mt-1 text-lg font-black">{shortAddress(address)}</p>
          </div>
          <button
            type="button"
            onClick={() => disconnect()}
            className="inline-flex h-11 items-center gap-2 rounded-md border-2 border-[#19140f] bg-[#fff8e8] px-3 font-black"
          >
            <LogOut size={18} />
            Disconnect
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="black-card rounded-lg bg-white p-4">
      <div className="mb-3 flex items-center gap-2">
        <Wallet size={20} />
        <p className="font-black">Choose a wallet</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {walletButtons.map((wallet) => (
          <button
            key={wallet.label}
            type="button"
            disabled={isPending}
            onClick={() => connectWallet(wallet.label, wallet)}
            className="rounded-md border-2 border-[#19140f] bg-[#ff7a1a] px-3 py-3 font-black text-white shadow-[3px_3px_0_#19140f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {wallet.label}
          </button>
        ))}
      </div>
      {message ? <p className="mt-3 rounded-md bg-[#ffe56e] px-3 py-2 text-sm font-bold">{message}</p> : null}
    </section>
  );
}
