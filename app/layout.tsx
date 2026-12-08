import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "提示島｜收藏每一次靈感",
  description: "用圖片與提示詞記錄創作，將靈感收藏在自己的 Google Drive。",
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
    <html lang="zh-Hant">
      <body className="antialiased">{children}</body>
    </html>
  );
}
