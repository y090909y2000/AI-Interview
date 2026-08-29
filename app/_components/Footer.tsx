// ────────────────────────────────────────────────────────────────────────────
// app/_components/Footer.tsx
//
// Landing Page 最下方的頁尾：產品簡介 + 幾組連結 + 版權。
// 一樣是 Server Component（純靜態）。
// ────────────────────────────────────────────────────────────────────────────

import Link from "next/link";

// 頁尾分組連結。目前多半是錨點或佔位（#），實際專案可換成真實頁面。
const COLUMNS = [
  {
    title: "產品",
    links: [
      { label: "功能特色", href: "#features" },
      { label: "運作方式", href: "#how" },
      { label: "開始練習", href: "/interview" },
    ],
  },
  {
    title: "資源",
    links: [
      { label: "常見問題", href: "#faq" },
      { label: "面試準備指南", href: "#" },
      { label: "更新紀錄", href: "#" },
    ],
  },
  {
    title: "關於",
    links: [
      { label: "隱私權政策", href: "#" },
      { label: "服務條款", href: "#" },
      { label: "聯絡我們", href: "#" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          {/* 左側：品牌 + 一句話介紹 */}
          <div>
            <p className="text-base font-semibold tracking-tight">
              Interview<span className="text-gradient">Lab</span>
            </p>
            <p className="mt-3 max-w-xs text-sm leading-6 text-muted">
              用 AI 面試官陪你練習。貼上職缺、選好題數，就能得到擬真的問答、
              逐題的更佳回答示範，以及一份可執行的總評。
            </p>
          </div>

          {/* 右側：連結分組 */}
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold">{col.title}</p>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="transition hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} InterviewLab. 為了練習而生。</p>
          <p>本產品的問答由 AI 生成，僅供練習參考。</p>
        </div>
      </div>
    </footer>
  );
}
