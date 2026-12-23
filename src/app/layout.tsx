import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { AnimeCursorEffects } from "@/components/layout/AnimeCursorEffects";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import "./globals.css";
import "../styles/stream-neubrutalism.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-y2k-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://mycircle.app"),
  applicationName: "MyCircle",
  title: {
    default: "MyCircle — Find your people, right around the corner",
    template: "%s | MyCircle",
  },
  description:
    "Meet your local people, find interest-based circles near you, and build real friendships. Discover neighborhood communities and join the conversation on MyCircle.",
  keywords: [
    "local communities", "meet people nearby", "interest groups near me", "neighborhood community", "local social groups", "community chat", "find your people", "MyCircle",
  ],
  category: "community",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "MyCircle",
    title: "Find your people, right around the corner | MyCircle",
    description: "Discover local circles built around the things you love. Find your people and make your neighborhood feel smaller.",
    url: "/",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "MyCircle — Find your people, right around the corner" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Find your people, right around the corner | MyCircle",
    description: "Discover local circles built around the things you love.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = window.localStorage.getItem("mycircle-theme");
    var theme = saved === "light" || saved === "dark" ? saved : "dark";
    var root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#FFFBEB] text-black antialiased dark:bg-[#0B0C14] dark:text-[#F5F5FF]">
        <ThemeProvider>
          {children}
          <AnimeCursorEffects />
        </ThemeProvider>
      </body>
    </html>
  );
}
