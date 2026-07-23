# BaseQuest Lite

BaseQuest Lite is a lightweight Base Mini App for repeatable quest completions, stamp collection, reward points, and referrals.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Fill in `NEXT_PUBLIC_DATA_SUFFIX` after Base attribution encoding is available.
3. Run `npm install`.
4. Run `npm run dev`.

## Production

Production is configured for Base mainnet.

Contract: `0xd328D88BF4Cc32A698A3026Aa7Ee13243e0Edd98`

## Key files

- Contract: `contracts/BaseQuestLite.sol`
- ABI: `lib/baseQuestLiteAbi.ts`
- Wagmi config and connectors: `lib/wagmi.ts`
- Main app UI: `app/page.tsx`
- Base offchain attribution meta tag: `app/layout.tsx`

## Wallets

The UI intentionally exposes only OKX Wallet, MetaMask, and Coinbase Wallet.

## Deployment notes

The app uses only OKX Wallet, MetaMask, and Coinbase Wallet connection buttons. Write calls pass the same ERC-8021 `dataSuffix` from `NEXT_PUBLIC_DATA_SUFFIX`.
