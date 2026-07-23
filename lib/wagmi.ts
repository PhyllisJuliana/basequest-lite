import { baseAccount, coinbaseWallet, injected } from "wagmi/connectors";
import { cookieStorage, createConfig, createStorage, http } from "wagmi";
import { base } from "wagmi/chains";
import { Attribution } from "ox/erc8021";
import type { EIP1193Provider } from "viem";

export const builderCode = process.env.NEXT_PUBLIC_BUILDER_CODE?.trim() || "bc_exazbir2";
export const dataSuffix = Attribution.toDataSuffix({ codes: [builderCode] }) as `0x${string}`;

type WalletProvider = EIP1193Provider & {
  isOkxWallet?: true;
  isOKExWallet?: true;
  isMetaMask?: true;
  providers?: WalletProvider[];
};

type WalletWindow = Window & {
  ethereum?: WalletProvider;
  okxwallet?: WalletProvider;
  okexchain?: WalletProvider;
};

type Eip6963ProviderDetail = {
  info: {
    name: string;
    rdns?: string;
    uuid: string;
  };
  provider: WalletProvider;
};

const discoveredProviders: Eip6963ProviderDetail[] = [];

if (typeof window !== "undefined") {
  window.addEventListener("eip6963:announceProvider", ((event: CustomEvent<Eip6963ProviderDetail>) => {
    if (!discoveredProviders.some((item) => item.info.uuid === event.detail.info.uuid)) {
      discoveredProviders.push(event.detail);
    }
  }) as EventListener);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

export async function discoverInjectedWallets() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((resolve) => window.setTimeout(resolve, 150));
}

function allInjectedProviders(window?: unknown) {
  const walletWindow = window as WalletWindow | undefined;
  const providers = [
    ...discoveredProviders.map((item) => item.provider),
    ...(walletWindow?.ethereum?.providers || []),
    walletWindow?.ethereum,
    walletWindow?.okxwallet,
    walletWindow?.okexchain
  ];
  return providers.filter(Boolean) as WalletProvider[];
}

function isOkxProvider(provider: WalletProvider) {
  return Boolean(provider.isOkxWallet || provider.isOKExWallet);
}

function isOkxAnnouncement(item: Eip6963ProviderDetail) {
  const label = `${item.info.name} ${item.info.rdns || ""}`.toLowerCase();
  return label.includes("okx") || label.includes("okex");
}

export const okxConnector = injected({
  target() {
    return {
      id: "okx",
      name: "OKX Wallet",
      provider(window) {
        const announced = discoveredProviders.find(isOkxAnnouncement)?.provider;
        return announced || allInjectedProviders(window).find(isOkxProvider);
      }
    };
  }
});

export const metaMaskConnector = injected({
  target() {
    return {
      id: "metamask",
      name: "MetaMask",
      provider(window) {
        return allInjectedProviders(window).find((provider) => provider.isMetaMask && !isOkxProvider(provider));
      }
    };
  }
});

export const coinbaseConnector = coinbaseWallet({
  appName: "BaseQuest Lite",
  preference: {
    options: "all"
  }
});

export const baseAccountConnector = baseAccount({
  appName: "BaseQuest Lite",
  preference: {
    options: "all"
  }
});

export const wagmiConfig = createConfig({
  chains: [base],
  connectors: [okxConnector, metaMaskConnector, coinbaseConnector, baseAccountConnector],
  storage: createStorage({
    storage: cookieStorage
  }),
  transports: {
    [base.id]: http()
  }
});
