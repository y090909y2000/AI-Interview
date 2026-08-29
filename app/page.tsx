// ════════════════════════════════════════════════════════════════════════════
// app/page.tsx  ──  首頁 / SaaS 風格 Landing Page
//
// 這是一個 Server Component（沒有 "use client"）：整頁都是靜態內容，
// 不需要 state 或事件，交給伺服器算好 HTML 直接送出，最快也最省。
//
// 版面由上到下：
//   Header（導覽列）→ Hero（主打）→ 數據條 → 功能特色 → 運作方式
//   → 產品預覽 → 常見問題 → CTA 呼籲 → Footer（頁尾）
// 每個區塊用 <section id="..."> 標記，Header 的錨點連結才能捲過來。
// ════════════════════════════════════════════════════════════════════════════

import Link from "next/link";
import Header from "./_components/Header";
import Footer from "./_components/Footer";

// ── 區塊資料：抽成陣列，畫面用 .map() 產生，之後要增減很方便 ──────────────
const FEATURES = [
  {
    icon: "🎯",
    title: "貼合職缺的出題",
    desc: "把真實的職缺描述貼進來，AI 會依這個角色的重點，出技術題、情境題與行為題。",
  },
  {
    icon: "🔁",
    title: "會追問的面試官",
    desc: "不是罐頭題庫。AI 會根據你上一個回答繼續深挖，還原真實面試的壓力與節奏。",
  },
  {
    icon: "💡",
    title: "逐題的更佳回答",
    desc: "每答完一題，都能展開「面試官建議」，看到一段結構完整、可直接參考的示範答案。",
  },
  {
    icon: "📊",
    title: "可執行的總評",
    desc: "面試結束給 0–100 分，列出你的優勢、待加強項，以及下一步該怎麼準備。",
  },
  {
    icon: "🎚️",
    title: "題數自己決定",
    desc: "想快速暖身問 3 題，想完整操練問 10 題都行。1–20 題自由設定。",
  },
  {
    icon: "🕗",
    title: "隨時、免預約",
    desc: "不用約朋友、不用等排練。想到就打開，幾分鐘完成一輪完整練習。",
  },
];

const STEPS = [
  {
    step: "01",
    title: "貼上職缺描述",
    desc: "從人力銀行或公司官網複製 JD 貼進來，越完整，出題越準。",
  },
  {
    step: "02",
    title: "作答與被追問",
    desc: "像真的面試一樣一題一題回答，AI 會延伸追問，過程約 5–15 分鐘。",
  },
  {
    step: "03",
    title: "看建議、拿總評",
    desc: "逐題對照更好的回答方式，最後收下分數與準備方向，再練一次。",
  },
];

const FAQ = [
  {
    q: "需要自己準備 OpenAI API 金鑰嗎？",
    a: "需要。本服務採 BYOK（自帶金鑰）：第一次使用時，在畫面右上角「🔑 金鑰」貼上你自己的 OpenAI 金鑰即可。金鑰只存在你的瀏覽器（localStorage），不會上傳到我們的伺服器保存。",
  },
  {
    q: "會問幾題？可以改嗎？",
    a: "預設建議 3–5 題，但你可以在開始前自由設定 1 到 20 題。",
  },
  {
    q: "「更好的回答方式」是怎麼來的？",
    a: "每次你送出回答後，AI 面試官會針對「那一題」再生成一段結構完整的示範答案，預設收合，讓你先自己想過再看。",
  },
  {
    q: "我的作答會被儲存嗎？",
    a: "不會。對話只存在你當下的瀏覽器分頁，重新整理就消失，伺服器不留紀錄。",
  },
];

export default function Home() {
  return (
    <>
      <Header />

      <main className="bg-grid">
        {/* ─────────────── Hero：主打區 ─────────────── */}
        <section className="relative overflow-hidden">
          {/* 背景光暈 */}
          <div className="bg-aurora pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-3xl px-6 py-24 text-center sm:py-32">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              自帶金鑰 · 由 OpenAI 驅動
            </span>

            <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
              把每一場面試，
              <br />
              <span className="text-gradient">先在這裡練過一遍</span>
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
              貼上職缺描述，AI 面試官會出題、追問、評分，
              並針對每一題告訴你「更好的回答方式」。
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/interview"
                className="glow inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-accent to-accent-2 px-8 text-sm font-semibold text-white transition hover:opacity-95"
              >
                免費開始模擬面試 →
              </Link>
              <a
                href="#how"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-card px-8 text-sm font-medium text-muted transition hover:text-foreground"
              >
                看看怎麼運作
              </a>
            </div>
          </div>
        </section>

        {/* ─────────────── 數據條 ─────────────── */}
        <section className="border-y border-border bg-card/40">
          <div className="mx-auto grid max-w-4xl grid-cols-2 divide-x divide-border px-6 py-8 text-center sm:grid-cols-4">
            {[
              ["1–20", "題數自由設定"],
              ["3 種", "技術 / 情境 / 行為題"],
              ["逐題", "更佳回答示範"],
              ["0–100", "面試總評分數"],
            ].map(([big, small]) => (
              <div key={small} className="px-3">
                <p className="text-2xl font-semibold text-gradient">{big}</p>
                <p className="mt-1 text-xs text-muted">{small}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ─────────────── 功能特色 ─────────────── */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              練習要像真的，<span className="text-gradient">回饋要能用</span>
            </h2>
            <p className="mt-4 text-muted">
              InterviewLab 不只丟題目給你，而是還原一場會追問、有評分、給方向的面試。
            </p>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-border bg-card p-6 transition hover:border-accent/50"
              >
                <div className="text-2xl">{f.icon}</div>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ─────────────── 運作方式 ─────────────── */}
        <section id="how" className="scroll-mt-20 border-y border-border bg-card/40">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                三步驟，開始一輪完整練習
              </h2>
            </div>

            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.step} className="rounded-2xl border border-border bg-background p-7">
                  <span className="font-mono text-sm text-accent">{s.step}</span>
                  <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─────────────── 產品預覽（用純 HTML/CSS 畫一個示意畫面）─────────────── */}
        <section className="mx-auto max-w-5xl px-6 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              問答、建議、總評，<span className="text-gradient">一頁看完</span>
            </h2>
          </div>

          <div className="glow mt-12 overflow-hidden rounded-2xl border border-border bg-card">
            {/* 假的視窗上緣 */}
            <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
              <span className="ml-3 text-xs text-muted">localhost:3000/interview</span>
            </div>

            <div className="space-y-4 p-6 text-sm">
              <div className="inline-flex rounded-md bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                第 2 / 4 題
              </div>
              <p className="leading-7">
                你提到主導過設計系統，能不能舉一個實際例子，說明你如何說服團隊採用它、
                以及後來帶來什麼影響？
              </p>
              <div className="rounded-xl border border-border bg-background p-3.5 text-muted">
                我的回答：我們當時元件重複率很高……
              </div>
              <div className="rounded-xl border border-accent/30 bg-accent/5 p-3.5">
                <p className="text-xs font-medium text-accent">💡 面試官建議 — 更好的回答方式</p>
                <p className="mt-2 leading-7 text-muted">
                  「我會用 STAR 來講：情境是元件重複率高、改版成本大；我的任務是……」
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ─────────────── 常見問題 ─────────────── */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-6 py-24">
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            常見問題
          </h2>
          {/* <details>/<summary> 是原生 HTML 的可折疊區塊，不用任何 JS */}
          <div className="mt-10 divide-y divide-border rounded-2xl border border-border bg-card">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                  {item.q}
                  <span className="text-muted transition group-open:rotate-45">＋</span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ─────────────── 結尾 CTA 呼籲 ─────────────── */}
        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="bg-aurora relative overflow-hidden rounded-3xl border border-border bg-card px-6 py-16 text-center">
            <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">
              下一場面試前，先來一輪
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-muted">
              不用註冊，帶上你自己的 OpenAI 金鑰、貼上職缺就能開始。
            </p>
            <Link
              href="/interview"
              className="glow relative mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-accent to-accent-2 px-8 text-sm font-semibold text-white transition hover:opacity-95"
            >
              開始模擬面試 →
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
