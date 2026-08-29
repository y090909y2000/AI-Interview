"use client";

// ════════════════════════════════════════════════════════════════════════════
// app/interview/page.tsx  ──  AI 面試模擬器的主畫面（前端）
//
// 這是一個「Client Component」：檔案第一行的 "use client" 告訴 Next.js
// 這個檔案要打包到瀏覽器執行。因為它用到 useState、onClick、fetch 這些
// 只有在瀏覽器才有意義的東西。
//
// ── 整體流程（phase）───────────────────────────────────────────────────
//   1. "setup"        使用者填「職缺描述」+ 選「題數」，按開始
//   2. "interviewing" 一題一題問答；每答完一題，可展開看「更好的回答方式」
//   3. "finished"     顯示分數、優點、待加強、綜合建議
//
// ── 對話記憶放哪裡？────────────────────────────────────────────────────
//   放在前端的 `messages` state。每次呼叫 /api/interview 都把「整份對話」送過去，
//   後端不記憶任何東西（無狀態）。這樣最簡單，不需要資料庫。
//
// ── 一次請求的來回長怎樣？──────────────────────────────────────────────
//   前端: POST { jobDescription, questionCount, messages }
//   後端: 依「已回答題數」決定要出題還是給總評，回:
//         { type:"question", questionNumber, question, feedback }  或
//         { type:"result",   feedback, result:{score,strengths,...} }
// ════════════════════════════════════════════════════════════════════════════

import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  AnswerFeedback,
  ChatMessage,
  InterviewResponse,
  InterviewResult,
} from "@/lib/interview";

// 畫面上「一題」要顯示的資料（跟送給 API 的 messages 是兩回事，這個是給眼睛看的）。
interface QA {
  questionNumber: number;
  question: string;
  answer: string | null; // null = 這題使用者還沒回答
  feedback: AnswerFeedback | null; // 回答後，API 回傳的建議
}

type Phase = "setup" | "interviewing" | "finished";

// 快捷題數選項；使用者也能在下面自己輸入任意數字。
const QUICK_COUNTS = [3, 4, 5, 6, 8];

// localStorage 用來存金鑰的 key 名稱。
// 注意：localStorage 是「以網域為單位」存在使用者「這一台瀏覽器」，
// 不會同步到其他裝置，也不會傳到我們的伺服器儲存。
const KEY_STORAGE = "interviewlab.openai_key";

export default function InterviewPage() {
  // ── 所有 state 一覽 ────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>("setup");
  const [jobDescription, setJobDescription] = useState("");
  const [questionCount, setQuestionCount] = useState(4);
  const [messages, setMessages] = useState<ChatMessage[]>([]); // 送 API 的對話
  const [qaList, setQaList] = useState<QA[]>([]); // 畫面顯示用的題目清單
  const [currentAnswer, setCurrentAnswer] = useState(""); // 目前這題的作答框內容
  const [result, setResult] = useState<InterviewResult | null>(null);
  const [loading, setLoading] = useState(false); // 等 API 回覆時 = true
  const [error, setError] = useState<string | null>(null);

  // BYOK：使用者自帶的 OpenAI 金鑰。空字串 = 還沒設定。
  const [apiKey, setApiKey] = useState("");
  // 金鑰設定面板是否展開
  const [settingsOpen, setSettingsOpen] = useState(false);

  // ── 一進頁面：從 localStorage 把上次存的金鑰讀回來 ─────────────────────
  // 為什麼要放在 useEffect？因為 localStorage 只有瀏覽器才有，
  // 而元件第一次是在「伺服器」被算出來的（SSR），那時候讀會爆。
  // useEffect 裡的程式只在瀏覽器、畫面掛載後才跑，所以安全。
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY_STORAGE);
      if (saved) {
        setApiKey(saved);
      } else {
        setSettingsOpen(true); // 沒金鑰 → 自動把設定面板打開提醒使用者
      }
    } catch {
      // 無痕模式 / 瀏覽器封鎖 storage 時會丟例外，忽略即可
    }
  }, []);

  // ── 儲存 / 移除金鑰 ─────────────────────────────────────────────────
  function persistKey(next: string) {
    const trimmed = next.trim();
    setApiKey(trimmed);
    try {
      if (trimmed) localStorage.setItem(KEY_STORAGE, trimmed);
      else localStorage.removeItem(KEY_STORAGE);
    } catch {
      // 同上，storage 不可用時就只留在記憶體，這次 session 還是能用
    }
  }

  // ── 共用小工具：呼叫後端 API ─────────────────────────────────────────
  // 傳入「這一輪之後的完整對話」，回傳後端整理好的結果物件。
  async function callInterviewApi(
    nextMessages: ChatMessage[],
  ): Promise<InterviewResponse> {
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // BYOK：把使用者的金鑰放進自訂 header 帶給後端。
        // 後端用它去呼叫 OpenAI，用完即丟、不儲存。
        "x-openai-key": apiKey,
      },
      body: JSON.stringify({ jobDescription, questionCount, messages: nextMessages }),
    });
    const data = await res.json();
    // 後端出錯時會回 { error, detail } 且 HTTP 狀態非 2xx
    if (!res.ok) throw new Error(data.error || "發生未知錯誤");
    return data as InterviewResponse;
  }

  // ── 動作 1：開始面試 ─────────────────────────────────────────────────
  async function handleStart() {
    setError(null);
    // BYOK：沒設定金鑰就先擋下，並把設定面板打開
    if (!apiKey) {
      setSettingsOpen(true);
      setError("請先在右上角「🔑 金鑰」填入你自己的 OpenAI API 金鑰");
      return;
    }
    if (jobDescription.trim().length < 10) {
      setError("請先貼上完整一點的職缺描述（至少 10 個字）");
      return;
    }
    setLoading(true);
    try {
      // 對話目前是空的 → 後端會回「第一題」
      const data = await callInterviewApi([]);
      if (data.type !== "question") throw new Error("預期第一輪要拿到題目");

      // 把第一題同時記進「送 API 的對話」與「畫面清單」
      setMessages([{ role: "assistant", content: data.question }]);
      setQaList([
        {
          questionNumber: data.questionNumber,
          question: data.question,
          answer: null,
          feedback: null,
        },
      ]);
      setPhase("interviewing");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  // ── 動作 2：送出目前這題的回答 ───────────────────────────────────────
  async function handleSubmitAnswer() {
    const answer = currentAnswer.trim();
    if (!answer || loading) return;
    setError(null);
    setLoading(true);

    // 把使用者的回答加到對話尾巴，這份新對話就是要送給 API 的
    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: answer },
    ];

    try {
      const data = await callInterviewApi(nextMessages);

      // (a) 先把「剛剛回答的那一題」補上 answer 與 feedback
      setQaList((prev) => {
        const copy = [...prev];
        const lastIndex = copy.length - 1;
        copy[lastIndex] = { ...copy[lastIndex], answer, feedback: data.feedback };
        return copy;
      });

      if (data.type === "question") {
        // (b-1) 還有下一題：把新題目記進對話 + 畫面清單
        setMessages([...nextMessages, { role: "assistant", content: data.question }]);
        setQaList((prev) => [
          ...prev,
          {
            questionNumber: data.questionNumber,
            question: data.question,
            answer: null,
            feedback: null,
          },
        ]);
      } else {
        // (b-2) 面試結束：存下總評，切到 finished 畫面
        setMessages(nextMessages);
        setResult(data.result);
        setPhase("finished");
      }
      setCurrentAnswer(""); // 清空作答框
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  // ── 動作 3：整場重來 ─────────────────────────────────────────────────
  function handleRestart() {
    setPhase("setup");
    setMessages([]);
    setQaList([]);
    setCurrentAnswer("");
    setResult(null);
    setError(null);
  }

  // 已回答題數 / 進度，用於畫進度條
  const answeredCount = qaList.filter((q) => q.answer !== null).length;

  return (
    <div className="relative min-h-screen bg-grid">
      {/* 頂部細長導覽列：回首頁 + 金鑰狀態 + 品牌 */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3.5">
          <Link href="/" className="text-sm text-muted transition hover:text-foreground">
            ← 回首頁
          </Link>
          <div className="flex items-center gap-3">
            {/* 金鑰狀態按鈕：點了會展開/收合設定面板 */}
            <button
              onClick={() => setSettingsOpen((o) => !o)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                apiKey
                  ? "border-border bg-card text-muted hover:text-foreground"
                  : "border-accent/60 bg-accent/15 text-foreground"
              }`}
            >
              🔑 {apiKey ? "金鑰已設定" : "設定金鑰"}
            </button>
            <span className="text-sm font-semibold tracking-tight">
              Interview<span className="text-gradient">Lab</span>
            </span>
          </div>
        </div>

        {/* 金鑰設定面板（展開時才出現，貼在導覽列下方） */}
        {settingsOpen && (
          <KeyManager
            apiKey={apiKey}
            onSave={persistKey}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        {/* ─────────── 階段 1：設定 ─────────── */}
        {phase === "setup" && (
          <section className="animate-in">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              開始一場 <span className="text-gradient">模擬面試</span>
            </h1>
            <p className="mt-2 text-muted">
              貼上你想應徵的職缺描述，選好題數，AI 面試官就會開始出題。
            </p>

            {/* BYOK 提醒：還沒設定金鑰時顯示 */}
            {!apiKey && (
              <button
                onClick={() => setSettingsOpen(true)}
                className="mt-5 flex w-full items-center gap-3 rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-left text-sm transition hover:bg-accent/15"
              >
                <span className="text-lg">🔑</span>
                <span>
                  <span className="font-medium">先設定你的 OpenAI API 金鑰</span>
                  <span className="block text-muted">
                    本服務採 BYOK（自帶金鑰）。點這裡展開設定，金鑰只會存在你的瀏覽器。
                  </span>
                </span>
              </button>
            )}

            {/* 職缺描述輸入 */}
            <label className="mt-8 block text-sm font-medium">職缺描述（JD）</label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={8}
              placeholder="例如：我們正在找一位資深前端工程師，需熟悉 React / TypeScript，有 SSR 經驗，能與設計師密切合作…"
              className="mt-2 w-full resize-y rounded-xl border border-border bg-card p-4 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent"
            />

            {/* 題數選擇：快捷按鈕 + 自訂數字 */}
            <label className="mt-6 block text-sm font-medium">要問幾題？</label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {QUICK_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuestionCount(n)}
                  className={`h-10 w-12 rounded-lg border text-sm transition ${
                    questionCount === n
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-border bg-card text-muted hover:text-foreground"
                  }`}
                >
                  {n}
                </button>
              ))}
              {/* 自訂題數：1~20 */}
              <div className="flex items-center gap-2 pl-2 text-sm text-muted">
                <span>或自訂</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={questionCount}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v)) setQuestionCount(Math.min(20, Math.max(1, v)));
                  }}
                  className="h-10 w-16 rounded-lg border border-border bg-card px-2 text-center text-foreground outline-none focus:border-accent"
                />
                <span>題</span>
              </div>
            </div>

            {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

            <button
              onClick={handleStart}
              disabled={loading}
              className="glow mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-accent to-accent-2 px-7 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              {loading ? "AI 面試官準備中…" : "開始面試"}
            </button>
          </section>
        )}

        {/* ─────────── 階段 2 & 3：面試中 / 已結束 都會顯示題目清單 ─────────── */}
        {phase !== "setup" && (
          <section className="animate-in">
            {/* 進度列 */}
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  進度 {answeredCount} / {questionCount}
                </span>
                {phase === "interviewing" && <span>作答中…</span>}
                {phase === "finished" && <span>面試結束</span>}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-all"
                  style={{
                    width: `${Math.min(100, (answeredCount / questionCount) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* 題目卡片列表 */}
            <div className="space-y-5">
              {qaList.map((qa, i) => (
                <QACard
                  key={i}
                  qa={qa}
                  isCurrent={
                    phase === "interviewing" &&
                    i === qaList.length - 1 &&
                    qa.answer === null
                  }
                  totalQuestions={questionCount}
                  currentAnswer={currentAnswer}
                  onAnswerChange={setCurrentAnswer}
                  onSubmit={handleSubmitAnswer}
                  loading={loading}
                />
              ))}
            </div>

            {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

            {/* 階段 3：總評卡 */}
            {phase === "finished" && result && (
              <ResultCard result={result} onRestart={handleRestart} />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// <KeyManager> —— BYOK 金鑰設定面板。
//   - 輸入 / 顯示 / 隱藏 / 儲存 / 移除 使用者自己的 OpenAI 金鑰
//   - 儲存後由父層寫進 localStorage（persistKey）
//   本身不碰 localStorage，只透過 onSave 把值往上傳，職責單純好測。
// ────────────────────────────────────────────────────────────────────────────
function KeyManager({
  apiKey,
  onSave,
  onClose,
}: {
  apiKey: string;
  onSave: (key: string) => void;
  onClose: () => void;
}) {
  // draft = 輸入框裡「還沒按儲存」的暫存值
  const [draft, setDraft] = useState(apiKey);
  const [show, setShow] = useState(false);

  // 外部 apiKey 變了（例如按了移除），同步回輸入框
  useEffect(() => setDraft(apiKey), [apiKey]);

  return (
    <div className="border-t border-border bg-card/95 backdrop-blur">
      <div className="mx-auto max-w-3xl px-5 py-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">🔑 OpenAI API 金鑰（BYOK）</p>
          <button
            onClick={onClose}
            className="text-xs text-muted transition hover:text-foreground"
          >
            收合 ▲
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-5 text-muted">
          本服務不提供金鑰，請使用你自己的。金鑰只會存在「這個瀏覽器」的 localStorage，
          每次出題時透過你的請求傳給本站 API 代呼叫 OpenAI，我們不會保存它。
          <a
            href="https://platform.openai.com/api-keys"
            target="_blank"
            rel="noreferrer"
            className="ml-1 text-accent underline"
          >
            前往 OpenAI 取得金鑰 ↗
          </a>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type={show ? "text" : "password"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="sk-..."
            autoComplete="off"
            className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 font-mono text-sm outline-none transition focus:border-accent"
          />
          <button
            onClick={() => setShow((s) => !s)}
            className="h-10 shrink-0 rounded-lg border border-border px-3 text-xs text-muted transition hover:text-foreground"
          >
            {show ? "隱藏" : "顯示"}
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="h-10 shrink-0 rounded-lg bg-gradient-to-r from-accent to-accent-2 px-4 text-sm font-semibold text-white transition hover:opacity-95"
          >
            儲存
          </button>
          {apiKey && (
            <button
              onClick={() => onSave("")}
              className="h-10 shrink-0 rounded-lg border border-border px-3 text-xs text-red-400 transition hover:border-red-400/60"
            >
              移除
            </button>
          )}
        </div>

        {/* 已設定時，只顯示尾碼讓使用者確認是哪把金鑰 */}
        {apiKey && (
          <p className="mt-2 text-xs text-muted">
            目前使用：<span className="font-mono">sk-…{apiKey.slice(-4)}</span>
          </p>
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// <QACard> —— 一張「題目卡」。
//   - 如果是「目前這題」（還沒作答）→ 顯示作答框 + 送出按鈕
//   - 如果已作答            → 顯示使用者的答案 + 可展開的「更好的回答方式」
// ────────────────────────────────────────────────────────────────────────────
function QACard({
  qa,
  isCurrent,
  totalQuestions,
  currentAnswer,
  onAnswerChange,
  onSubmit,
  loading,
}: {
  qa: QA;
  isCurrent: boolean;
  totalQuestions: number;
  currentAnswer: string;
  onAnswerChange: (v: string) => void;
  onSubmit: () => void;
  loading: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border bg-card p-5 transition ${
        isCurrent ? "border-accent/60" : "border-border"
      }`}
    >
      {/* 題號 + 題目 */}
      <div className="flex items-center gap-2 text-xs font-medium text-accent">
        <span className="rounded-md bg-accent/15 px-2 py-0.5">
          第 {qa.questionNumber} / {totalQuestions} 題
        </span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-7">{qa.question}</p>

      {/* 目前這題：作答區 */}
      {isCurrent && (
        <div className="mt-4">
          <textarea
            value={currentAnswer}
            onChange={(e) => onAnswerChange(e.target.value)}
            rows={6}
            placeholder="在這裡輸入你的回答…（可以想像是真的在面試現場口說）"
            className="w-full resize-y rounded-xl border border-border bg-background p-3.5 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent"
            // 小便利：按 Ctrl/⌘ + Enter 直接送出
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") onSubmit();
            }}
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              onClick={onSubmit}
              disabled={loading || !currentAnswer.trim()}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-gradient-to-r from-accent to-accent-2 px-5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "面試官思考中…" : "送出回答"}
            </button>
            <span className="text-xs text-muted">⌘/Ctrl + Enter 也可送出</span>
          </div>
        </div>
      )}

      {/* 已作答：顯示答案 + 建議 */}
      {qa.answer !== null && (
        <div className="mt-4">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="mb-1 text-xs font-medium text-muted">你的回答</p>
            <p className="whitespace-pre-wrap text-sm leading-7">{qa.answer}</p>
          </div>
          {qa.feedback && <FeedbackBox feedback={qa.feedback} />}
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// <FeedbackBox> —— 可展開/收合的「面試官建議」。
//   預設收合，讓使用者「先自己想過再看解答」，需要時再點開。
// ────────────────────────────────────────────────────────────────────────────
function FeedbackBox({ feedback }: { feedback: AnswerFeedback }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-accent/30 bg-accent/5">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-3.5 py-3 text-left text-sm font-medium text-accent"
      >
        <span>💡 面試官建議 — 點評與更好的回答方式</span>
        <span className="text-xs">{open ? "收合 ▲" : "展開 ▼"}</span>
      </button>
      {open && (
        <div className="border-t border-accent/20 px-3.5 py-3.5 text-sm leading-7">
          <p className="text-muted">
            <span className="font-semibold text-foreground">點評：</span>
            {feedback.comment}
          </p>
          <p className="mt-3 whitespace-pre-wrap">
            <span className="font-semibold text-foreground">可以這樣回答：</span>
            <br />
            {feedback.betterAnswer}
          </p>
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// <ResultCard> —— 面試結束後的總評：分數環 + 優點 + 待加強 + 綜合建議。
// ────────────────────────────────────────────────────────────────────────────
function ResultCard({
  result,
  onRestart,
}: {
  result: InterviewResult;
  onRestart: () => void;
}) {
  return (
    <div className="glow mt-8 rounded-2xl border border-accent/40 bg-card p-6">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <ScoreRing score={result.score} />
        <div>
          <h2 className="text-lg font-semibold">面試總評</h2>
          <p className="mt-1 text-sm leading-7 text-muted">{result.suggestion}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="mb-2 text-sm font-semibold text-emerald-400">表現不錯的地方</p>
          <ul className="space-y-1.5 text-sm leading-6 text-muted">
            {result.strengths.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="mb-2 text-sm font-semibold text-amber-400">可以再加強的地方</p>
          <ul className="space-y-1.5 text-sm leading-6 text-muted">
            {result.improvements.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
      </div>

      <button
        onClick={onRestart}
        className="mt-6 inline-flex h-11 items-center justify-center rounded-lg border border-border bg-background px-6 text-sm font-medium transition hover:border-accent hover:text-accent"
      >
        再練一次
      </button>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// <ScoreRing> —— 用一個 SVG 圓環把 0~100 分視覺化。
//   原理：圓周長 = 2πr。用 strokeDasharray = 圓周長，
//   再用 strokeDashoffset 把「還沒得到的分數」那段藏起來。
// ────────────────────────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 52; // 半徑
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);

  return (
    <svg width="132" height="132" viewBox="0 0 132 132" className="shrink-0">
      {/* 底圈（灰） */}
      <circle
        cx="66"
        cy="66"
        r={r}
        fill="none"
        stroke="var(--border)"
        strokeWidth="12"
      />
      {/* 分數圈（漸層），從 12 點鐘方向開始（rotate -90） */}
      <circle
        cx="66"
        cy="66"
        r={r}
        fill="none"
        stroke="url(#scoreGradient)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 66 66)"
      />
      <defs>
        <linearGradient id="scoreGradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <text
        x="66"
        y="66"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="28"
        fontWeight="700"
        fill="var(--foreground)"
      >
        {clamped}
      </text>
    </svg>
  );
}
