import type { Metadata } from "next";
import { Overpass, Overpass_Mono } from "next/font/google";
import "./globals.css";

const sans = Overpass({ subsets: ["latin"], variable: "--font-sans" });
const mono = Overpass_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: "OAuth app guides", template: "%s | OAuth app guides" },
  description: "What it takes to set up an OAuth app and get it approved.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
