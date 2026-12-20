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
  title: "MyCircle — Real-Time Interest Circles",
  description:
    "Find your circle, match by interests, and chat in real time with Neubrutalist clarity.",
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
