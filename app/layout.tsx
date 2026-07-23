import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "BaseQuest Lite",
  description: "Complete quests. Collect stamps. Earn points."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <meta name="base:app_id" content="6a61e5f9426d14cfbad57a5f" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
