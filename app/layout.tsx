import "./globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import ThemeProvider from "@/components/ThemeProvider";
import ThemeToggle from "@/components/ThemeToggle";
import SiteFooter from "@/components/SiteFooter";
import { SITE_URL as siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "The Start Up: We Build, Secure and Run Business Systems",
    template: "%s | The Start Up",
  },
  description:
      "We review and secure the tools you already use, build new ones in 30 days, and look after them every month. Fixed prices. For firms trusted with client records.",
  keywords: [
    "application security review",
    "AI-built app security",
    "no-code app security review",
    "managed business software",
    "custom software for insurance agencies",
    "custom software for accounting firms",
    "custom software for law firms",
    "30-day software build",
  ],
  icons: {
    icon: "/logo-icon.png",
    apple: "/logo-icon.png",
  },
  authors: [{ name: "The Start Up" }],
  creator: "The Start Up",
  publisher: "The Start Up",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "The Start Up",
    title: "The Start Up: We Build, Secure and Run Business Systems",
    description:
      "We review and secure the tools you already use, build new ones in 30 days, and look after them every month. Fixed prices. For firms trusted with client records.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "The Start Up: We Build, Secure and Run Business Systems",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "The Start Up: We Build, Secure and Run Business Systems",
    description:
      "We review and secure the tools you already use, build new ones in 30 days, and look after them every month. Fixed prices. For firms trusted with client records.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>
          {children}
          <SiteFooter />
          <ThemeToggle />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
