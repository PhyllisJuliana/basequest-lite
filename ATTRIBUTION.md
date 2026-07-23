# Base Attribution

Offchain attribution is implemented directly in `app/layout.tsx` with:

```html
<meta name="base:app_id" content="6a61e5f9426d14cfbad57a5f" />
```

Onchain attribution is generated in `lib/wagmi.ts` with `Attribution.toDataSuffix({ codes: ["bc_exazbir2"] })`.

Regular wallet transactions append the suffix directly to calldata. Smart wallet calls pass it through `wallet_sendCalls` capabilities and fall back to suffixed calldata.
