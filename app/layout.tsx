import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// next/font 會自動把字體檔「自架」在自己的網域，
// 不會連到 Google 伺服器、也不會有版面跳動（layout shift）。
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 這裡設定的東西會被塞進每一頁的 <head>：分頁標題、SEO 描述、社群分享預覽等。
export const metadata: Metadata = {
  title: "InterviewLab — AI 面試模擬器",
  description:
    "貼上職缺描述，讓 AI 面試官出題、追問、評分，並針對每一題給你更好的回答方式。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-Hant"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
