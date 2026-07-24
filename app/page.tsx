"use client";

import { Check, Clipboard, Gift, Plus, Sparkles, Stamp, Trophy, Users } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Address, concatHex, encodeFunctionData, isAddress, zeroAddress } from "viem";
import { useAccount, useReadContract, useReadContracts, useSendCalls, useSendTransaction, useSwitchChain, useWaitForTransactionReceipt } from "wagmi";
import { base } from "wagmi/chains";
import { WalletPanel } from "@/components/WalletPanel";
import { contractAddress, questAbi, Quest } from "@/lib/contract";
import { dataSuffix } from "@/lib/wagmi";

const palette = ["#baf7d0", "#b9e5ff", "#ffc7de", "#ffe56e", "#ffd0a8"];
type QuestReadResult = readonly [`0x${string}`, string, bigint, boolean];

function formatBig(value?: bigint) {
  return (value || 0n).toString();
}

function shortAddress(address?: string) {
  if (!address) return "Not connected";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function Home() {
  const { address, chainId, connector, isConnected } = useAccount();
  const [selectedQuestId, setSelectedQuestId] = useState<bigint>(1n);
  const [title, setTitle] = useState("");
  const [points, setPoints] = useState("25");
  const [recent, setRecent] = useState<string[]>([]);
  const [actionMessage, setActionMessage] = useState("");
  const { sendTransactionAsync, data: txHash, isPending } = useSendTransaction();
  const { sendCallsAsync, isPending: isSendCallsPending } = useSendCalls();
  const { switchChainAsync } = useSwitchChain();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const referrer = useMemo<Address>(() => {
    if (typeof window === "undefined") return zeroAddress;
    const ref = new URLSearchParams(window.location.search).get("ref");
    return ref && isAddress(ref) ? ref : zeroAddress;
  }, []);

  const { data: questCount, refetch: refetchQuestCount } = useReadContract({
    address: contractAddress,
    abi: questAbi,
    functionName: "questCount",
    query: { enabled: contractAddress !== zeroAddress }
  });

  const questIds = useMemo(() => {
    const count = Number(questCount || 0n);
    return Array.from({ length: count }, (_, index) => BigInt(index + 1));
  }, [questCount]);

  const { data: questReads, refetch: refetchQuests } = useReadContracts({
    contracts: questIds.map((id) => ({
      address: contractAddress,
      abi: questAbi,
      functionName: "getQuest",
      args: [id]
    })),
    query: { enabled: questIds.length > 0 && contractAddress !== zeroAddress }
  });

  const quests: Quest[] = useMemo(
    () =>
      (questReads || [])
        .map((read, index) => {
          if (read.status !== "success") return null;
          const [creator, questTitle, pointsPerComplete, active] = read.result as unknown as QuestReadResult;
          return { id: questIds[index], creator, title: questTitle, pointsPerComplete, active };
        })
        .filter(Boolean) as Quest[],
    [questIds, questReads]
  );

  const selectedQuest = quests.find((quest) => quest.id === selectedQuestId) || quests[0];

  const { data: walletCompletions, refetch: refetchWalletCompletions } = useReadContract({
    address: contractAddress,
    abi: questAbi,
    functionName: "walletCompleteCount",
    args: [address || zeroAddress],
    query: { enabled: Boolean(address) && contractAddress !== zeroAddress }
  });

  const { data: rewardPoints, refetch: refetchRewardPoints } = useReadContract({
    address: contractAddress,
    abi: questAbi,
    functionName: "rewardPoints",
    args: [address || zeroAddress],
    query: { enabled: Boolean(address) && contractAddress !== zeroAddress }
  });

  const { data: referralOf } = useReadContract({
    address: contractAddress,
    abi: questAbi,
    functionName: "referralOf",
    args: [address || zeroAddress],
    query: { enabled: Boolean(address) && contractAddress !== zeroAddress }
  });

  const { data: totalCompletions, refetch: refetchTotalCompletions } = useReadContract({
    address: contractAddress,
    abi: questAbi,
    functionName: "totalCompletions",
    query: { enabled: contractAddress !== zeroAddress }
  });

  const { data: perQuestReads, refetch: refetchPerQuestReads } = useReadContracts({
    contracts: quests.map((quest) => ({
      address: contractAddress,
      abi: questAbi,
      functionName: "questCompleteCount",
      args: [quest.id, address || zeroAddress]
    })),
    query: { enabled: Boolean(address) && quests.length > 0 && contractAddress !== zeroAddress }
  });

  const completionByQuest = useMemo(() => {
    const counts = new Map<string, bigint>();
    (perQuestReads || []).forEach((read, index) => {
      if (read.status === "success") counts.set(quests[index].id.toString(), read.result as bigint);
    });
    return counts;
  }, [perQuestReads, quests]);

  const inviteLink = useMemo(() => {
    if (typeof window === "undefined" || !address) return "";
    const url = new URL(window.location.href);
    url.searchParams.set("ref", address);
    return url.toString();
  }, [address]);

  useEffect(() => {
    if (isSuccess) {
      setActionMessage("Transaction confirmed.");
      refetchQuestCount();
      refetchQuests();
      refetchWalletCompletions();
      refetchRewardPoints();
      refetchTotalCompletions();
      refetchPerQuestReads();
    }
  }, [isSuccess, refetchPerQuestReads, refetchQuestCount, refetchQuests, refetchRewardPoints, refetchTotalCompletions, refetchWalletCompletions]);

  async function sendAttributedTransaction(callData: `0x${string}`) {
    const data = concatHex([callData, dataSuffix]);
    const connectorId = connector?.id.toLowerCase() || "";
    const prefersSmartCalls = connectorId.includes("base") || connectorId.includes("coinbase");

    if (prefersSmartCalls) {
      try {
        await sendCallsAsync({
          calls: [{ to: contractAddress, data }],
          capabilities: { dataSuffix: { value: dataSuffix } },
          chainId: base.id,
          experimental_fallback: true
        });
        return;
      } catch {
        setActionMessage("Smart wallet attribution fallback in use.");
      }
    }

    return sendTransactionAsync({
      to: contractAddress,
      data,
      value: 0n
    });
  }

  async function completeSelectedQuest() {
    if (!selectedQuest) return;
    try {
      setActionMessage("");
      if (chainId !== base.id) await switchChainAsync({ chainId: base.id });
      const callData = encodeFunctionData({
        abi: questAbi,
        functionName: "completeQuest",
        args: [selectedQuest.id, referrer]
      });
      await sendAttributedTransaction(callData);
      setRecent((items) => [`Completed ${selectedQuest.title}`, ...items].slice(0, 5));
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : "Transaction failed.");
    }
  }

  async function createQuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setActionMessage("");
      const nextTitle = title.trim();
      const parsedPoints = BigInt(Math.max(1, Number(points || "1")));
      if (chainId !== base.id) await switchChainAsync({ chainId: base.id });
      const callData = encodeFunctionData({
        abi: questAbi,
        functionName: "createQuest",
        args: [nextTitle, parsedPoints]
      });
      await sendAttributedTransaction(callData);
      setRecent((items) => [`Created ${nextTitle}`, ...items].slice(0, 5));
      setTitle("");
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : "Transaction failed.");
    }
  }

  const transactionPending = isPending || isSendCallsPending || isConfirming;
  const primaryLabel = !isConnected ? "Connect Wallet" : transactionPending ? "Completing..." : Number(completionByQuest.get(selectedQuest?.id.toString() || "0") || 0n) > 0 ? "Complete Again" : "Complete Quest";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-24 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#19140f] bg-[#ffe56e] px-3 py-1 text-xs font-black uppercase">
            <Sparkles size={15} />
            Base Mini App
          </div>
          <h1 className="mt-3 text-4xl font-black tracking-normal sm:text-6xl">BaseQuest Lite</h1>
          <p className="mt-2 text-lg font-bold text-[#6f6256]">Complete quests. Collect stamps. Earn points.</p>
        </div>
        <div className="hidden rounded-lg border-3 border-[#19140f] bg-white px-4 py-3 text-right shadow-[4px_4px_0_#19140f] sm:block">
          <p className="text-xs font-black uppercase text-[#6f6256]">Network</p>
          <p className="font-black">Base</p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <section className="space-y-4">
          <WalletPanel />

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="black-card rounded-lg bg-[#baf7d0] p-4">
              <Stamp size={26} />
              <p className="mt-3 text-xs font-black uppercase">Total stamps collected</p>
              <p className="text-5xl font-black">{formatBig(walletCompletions)}</p>
            </div>
            <div className="black-card rounded-lg bg-[#ffc7de] p-4">
              <Trophy size={26} />
              <p className="mt-3 text-xs font-black uppercase">Reward points</p>
              <p className="text-5xl font-black">{formatBig(rewardPoints)}</p>
            </div>
            <div className="black-card rounded-lg bg-[#b9e5ff] p-4">
              <Gift size={26} />
              <p className="mt-3 text-xs font-black uppercase">All quest runs</p>
              <p className="text-5xl font-black">{formatBig(totalCompletions)}</p>
            </div>
          </div>

          <section id="quests" className="black-card rounded-lg bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-2xl font-black">Quest cards</h2>
              <p className="rounded-full bg-[#fff8e8] px-3 py-1 text-sm font-black">{quests.length} quest cards</p>
            </div>
            {contractAddress === zeroAddress ? (
              <div className="rounded-md border-2 border-dashed border-[#19140f] bg-[#ffe56e] p-4 font-bold">Add NEXT_PUBLIC_CONTRACT_ADDRESS after deploying the contract.</div>
            ) : quests.length === 0 ? (
              <div className="rounded-md border-2 border-dashed border-[#19140f] bg-[#fff8e8] p-4 font-bold">No quests yet. Create the first quest below.</div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {quests.map((quest, index) => {
                  const count = completionByQuest.get(quest.id.toString()) || 0n;
                  const selected = selectedQuest?.id === quest.id;
                  return (
                    <button
                      type="button"
                      key={quest.id.toString()}
                      onClick={() => setSelectedQuestId(quest.id)}
                      className={`stamp-edge min-h-44 rounded-lg border-3 border-[#19140f] p-4 text-left text-[#19140f] shadow-[4px_4px_0_#19140f] transition ${selected ? "translate-x-[-2px] translate-y-[-2px]" : ""}`}
                      style={{ backgroundColor: palette[index % palette.length] }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-black uppercase">Quest #{quest.id.toString()}</p>
                          <h3 className="mt-1 text-xl font-black">{quest.title}</h3>
                        </div>
                        {selected ? <Check size={24} /> : null}
                      </div>
                      <div className="mt-8 grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs font-black uppercase">Points</p>
                          <p className="text-2xl font-black">{quest.pointsPerComplete.toString()}</p>
                        </div>
                        <div>
                          <p className="text-xs font-black uppercase">Your stamps</p>
                          <p className="text-2xl font-black">{count.toString()}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <form onSubmit={createQuest} className="black-card rounded-lg bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <Plus size={21} />
              <h2 className="text-2xl font-black">Create a quest</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto]">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Quest title"
                className="h-12 rounded-md border-2 border-[#19140f] bg-[#fff8e8] px-3 font-bold outline-none"
                required
              />
              <input
                value={points}
                onChange={(event) => setPoints(event.target.value)}
                type="number"
                min="1"
                className="h-12 rounded-md border-2 border-[#19140f] bg-[#fff8e8] px-3 font-bold outline-none"
                required
              />
              <button
                type="submit"
                disabled={!isConnected || transactionPending || !title.trim()}
                className="h-12 rounded-md border-2 border-[#19140f] bg-[#ff7a1a] px-4 font-black text-white shadow-[3px_3px_0_#19140f] disabled:opacity-50"
              >
                Create
              </button>
            </div>
            {actionMessage ? <p className="mt-3 rounded-md bg-[#ffe56e] px-3 py-2 text-sm font-bold">{actionMessage}</p> : null}
            <p className="mt-3 text-xs font-bold text-[#6f6256]">
              Onchain attribution: data suffix enabled
            </p>
          </form>
        </section>

        <aside className="space-y-4">
          <section className="black-card rounded-lg bg-[#ffe56e] p-5">
            <p className="text-xs font-black uppercase">Main action</p>
            <button
              type="button"
              onClick={completeSelectedQuest}
              disabled={!isConnected || !selectedQuest || transactionPending}
              className="mt-3 min-h-14 w-full rounded-md border-3 border-[#19140f] bg-[#ff7a1a] px-4 text-lg font-black text-white shadow-[4px_4px_0_#19140f] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {primaryLabel}
            </button>
            <p className="mt-4 text-sm font-bold text-[#6f6256]">Selected: {selectedQuest?.title || "No quest selected"}</p>
          </section>

          <section id="invite" className="black-card rounded-lg bg-white p-4">
            <div className="flex items-center gap-2">
              <Users size={21} />
              <h2 className="text-xl font-black">Invite</h2>
            </div>
            <p className="mt-3 text-sm font-bold text-[#6f6256]">Wallet: {shortAddress(address)}</p>
            <p className="mt-1 text-sm font-bold text-[#6f6256]">Referrer: {referralOf && referralOf !== zeroAddress ? shortAddress(referralOf) : "None yet"}</p>
            <div className="mt-3 break-all rounded-md border-2 border-[#19140f] bg-[#fff8e8] p-3 text-sm font-bold">{inviteLink || "Connect wallet to create your referral link."}</div>
            <button
              type="button"
              disabled={!inviteLink}
              onClick={() => navigator.clipboard.writeText(inviteLink)}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border-2 border-[#19140f] bg-[#b9e5ff] px-3 font-black shadow-[3px_3px_0_#19140f] disabled:opacity-50"
            >
              <Clipboard size={18} />
              Copy referral link
            </button>
          </section>

          <section id="stamps" className="black-card rounded-lg bg-white p-4">
            <h2 className="text-xl font-black">Stamp album</h2>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {Array.from({ length: 12 }).map((_, index) => (
                <div
                  key={index}
                  className={`flex aspect-square items-center justify-center rounded-md border-2 border-[#19140f] font-black ${index < Number(walletCompletions || 0n) ? "bg-[#ffc7de]" : "bg-[#fff8e8]"}`}
                >
                  {index < Number(walletCompletions || 0n) ? <Stamp size={22} /> : ""}
                </div>
              ))}
            </div>
          </section>

          <section className="black-card rounded-lg bg-white p-4">
            <h2 className="text-xl font-black">Recent activity</h2>
            <div className="mt-3 space-y-2">
              {(recent.length ? recent : ["Ready for your first quest"]).map((item, index) => (
                <p key={`${item}-${index}`} className="rounded-md bg-[#fff8e8] px-3 py-2 text-sm font-bold">
                  {item}
                </p>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <nav className="fixed inset-x-0 bottom-0 mx-auto grid max-w-md grid-cols-3 gap-2 border-t-3 border-[#19140f] bg-white p-3 font-black sm:bottom-4 sm:rounded-lg sm:border-3 sm:shadow-[4px_4px_0_#19140f]">
        <a href="#quests" className="rounded-md bg-[#fff8e8] px-3 py-2 text-center">Quests</a>
        <a href="#stamps" className="rounded-md bg-[#fff8e8] px-3 py-2 text-center">Stamps</a>
        <a href="#invite" className="rounded-md bg-[#fff8e8] px-3 py-2 text-center">Invite</a>
      </nav>
    </main>
  );
}
