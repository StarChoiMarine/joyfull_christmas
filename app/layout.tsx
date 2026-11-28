import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "기쁜나무 — 기도로 밝히는 우리 마을",
  description: "편지와 말씀을 나누고, 함께 기도하면 나무가 빛나는 공동체 공간",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
