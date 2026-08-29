// ────────────────────────────────────────────────────────────────────────────
// app/_components/Header.tsx
//
// Landing Page 最上方的導覽列。
// 放在 _components 資料夾（底線開頭）→ Next.js 不會把它當成一條路由，
// 純粹是共用元件。這是一個 Server Component（沒有 "use client"），
// 因為它只是靜態畫面、沒有互動狀態。
// ────────────────────────────────────────────────────────────────────────────

import Link from "next/link";

// 導覽列中間的錨點連結：點了會捲到頁面對應的區塊（id）。
const NAV = [
  { label: "功能特色", href: "#features" },
  { label: "運作方式", href: "#how" },
  { label: "常見問題", href: "#faq" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        {/* 品牌 */}
        <Link href="/" className="text-base font-semibold tracking-tight">
          Interview<span className="text-gradient">Lab</span>
        </Link>

        {/* 中間錨點連結（手機隱藏） */}
        <nav className="hidden gap-8 text-sm text-muted md:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition hover:text-foreground">
              {item.label}
            </a>
          ))}
        </nav>

        {/* 右側 CTA：直接進入模擬器 */}
        <Link
          href="/interview"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium transition hover:border-accent hover:text-accent"
        >
          開始練習
        </Link>
      </div>
    </header>
  );
}
