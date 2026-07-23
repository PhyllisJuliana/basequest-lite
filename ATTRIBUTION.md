# Base Attribution

Offchain attribution is implemented directly in `app/layout.tsx` with:

```html
<meta name="base:app_id" content="6a61e5f9426d14cfbad57a5f" />
```

Onchain attribution is routed through `lib/wagmi.ts` as `dataSuffix`, then passed to each write call.

If a final ERC-8021 suffix is provided later, set it as `NEXT_PUBLIC_DATA_SUFFIX`.

The current placeholder suffix is `0x`.

Replace it before final onchain attribution verification.
