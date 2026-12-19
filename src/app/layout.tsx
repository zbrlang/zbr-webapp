import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, Space_Grotesk, Unbounded } from "next/font/google";
import { Toaster } from "sonner";
import { SessionProvider } from "next-auth/react";
import { RateLimitProvider } from "./components/RateLimitProvider";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--f-body" });
const display = Unbounded({ subsets: ["latin"], variable: "--f-display" });
const soft = Space_Grotesk({ subsets: ["latin"], variable: "--f-soft" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--f-serif" });

export const viewport: Viewport = {
  themeColor: "#000000",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://app.zbrlang.org"),
  alternates: { canonical: "./" },
  // Login-gated dashboard: keep it out of search results (the marketing site is zbrlang.org).
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  title: "ZBR Dashboard",
  description:
    "Dashboard for managing ZBR Discord bots",
  openGraph: {
    title: "ZBR Dashboard",
    description:
      "Dashboard for managing ZBR Discord bots",
    url: "https://app.zbrlang.org/",
    siteName: "ZBRLang",
    locale: "en_US",
    type: "website",
    images: [{ url: "https://zbrlang.org/images/zbr-winter.png" }],
  },
  twitter: {
    card: "summary",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${body.variable} ${display.variable} ${serif.variable} ${soft.variable}`}
      id="root-html"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const theme = localStorage.getItem('theme') || 'dark';
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <SessionProvider>
          <RateLimitProvider>{children}</RateLimitProvider>
          <Toaster position="bottom-right" />
        </SessionProvider>
      </body>
    </html>
  );
}
