import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vibeee — Prompt to App",
  description: "Describe an app. Watch an AI build it end-to-end.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
