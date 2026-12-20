import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";
import "../styles/stream-neubrutalism.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
});

export const metadata: Metadata = {
  title: "MyCircle — Real-Time Interest Circles",
  description:
    "Find your circle, match by interests, and chat in real time with Neubrutalist clarity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={spaceGrotesk.variable}>
      <body className="antialiased bg-[#FFFBEB] text-black min-h-screen">
        {children}
      </body>
    </html>
  );
}
