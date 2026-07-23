# Base Attribution

Offchain attribution is implemented directly in `app/layout.tsx` with:

```html
<meta name="base:app_id" content="6a61e5f9426d14cfbad57a5f" />
```

Onchain attribution is routed through `lib/wagmi.ts` as `dataSuffix`, then passed to each write call.
