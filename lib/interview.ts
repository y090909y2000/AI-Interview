// ────────────────────────────────────────────────────────────────────────────
// lib/interview.ts
//
// 這個檔案放「AI 面試模擬器」的共用型別（TypeScript type）與 prompt 產生邏輯。
// 前端（app/interview/page.tsx）和後端 API（app/api/interview/route.ts）都會 import 它。
//
// 為什麼要抽成一個檔案？
//   1. 型別只定義一次，前後端傳來傳去的資料格式不會對不起來。
//   2. 「怎麼跟 AI 講話」（prompt）是這個產品的核心邏輯，集中放好維護。
// ────────────────────────────────────────────────────────────────────────────

// 對話裡「一則訊息」的角色：
//   - "user"      = 求職者（也就是使用者）講的話
//   - "assistant" = AI 面試官講的話
export type Role = "user" | "assistant";

// 對話裡的一則訊息。
// 重點：整份對話陣列是存在「前端」的 React state。每次呼叫 API 都把整包送過去，
// 所以我們的後端是「無狀態（stateless）」的 —— 不需要資料庫、不需要 session，
// 伺服器收到請求 → 呼叫 OpenAI → 回覆 → 忘光光。
export interface ChatMessage {
  role: Role;
  content: string;
}

// 前端每次 POST /api/interview 時，送出的 request body 長這樣。
export interface InterviewRequest {
  jobDescription: string; // 使用者貼上的「職缺描述」
  questionCount: number; // 使用者自己選的「總題數」（不限 3~5，1~20 都可以）
  messages: ChatMessage[]; // 到目前為止的完整對話
}

// 針對「使用者上一題的回答」，AI 給的建議。
// 第一輪（還沒有任何回答）時不會有，所以型別上會是 null。
export interface AnswerFeedback {
  comment: string; // 對上一個回答的簡短點評：優點 + 可以更好的地方
  betterAnswer: string; // 這一題「更好的回答方式」示範，給使用者當範本
}

// 面試全部結束後，AI 給的總評。
export interface InterviewResult {
  score: number; // 0~100 分，整體面試表現
  strengths: string[]; // 表現不錯的地方
  improvements: string[]; // 需要加強的地方
  suggestion: string; // 綜合建議：接下來怎麼準備
}

// API 回給前端的資料。
// 這裡用 TypeScript 的「可辨識聯合型別（discriminated union）」：
// 用 type 欄位（"question" 或 "result"）來區分是「還在面試」還是「面試結束」，
// 前端就能用 if (data.type === "question") 安全地取用對應欄位。
export type InterviewResponse =
  | {
      type: "question"; // 還在面試中，這是下一題
      questionNumber: number; // 這是第幾題（從 1 開始算）
      question: string; // 面試官問的問題
      feedback: AnswerFeedback | null; // 對「上一題」的建議（第一題時為 null）
    }
  | {
      type: "result"; // 面試結束，這是總評
      feedback: AnswerFeedback | null; // 對「最後一題」的建議
      result: InterviewResult;
    };

// ────────────────────────────────────────────────────────────────────────────
// buildSystemPrompt —— 產生要餵給 OpenAI 的「system prompt」
//
// system prompt 決定 AI 的「人設」與「規則」。它是整個模擬器最關鍵的一段。
// 我們在這裡要求 AI：
//   1. 扮演「這個職缺」的資深面試官
//   2. 一次只問一題
//   3. 全程用繁體中文（台灣用語）
//   4. 一定只回「合法的 JSON 物件」，而且欄位格式固定 —— 這樣後端 JSON.parse 幾乎不會爆
//
// 參數 answeredCount = 使用者「已經回答過的題數」。
//   - 還沒問完（answeredCount < questionCount） → 要求 AI 出下一題
//   - 已經問完（answeredCount >= questionCount） → 要求 AI 給最終總評
// ────────────────────────────────────────────────────────────────────────────
export function buildSystemPrompt(
  jobDescription: string,
  questionCount: number,
  answeredCount: number,
): string {
  // 這一輪是不是「最後一輪」（該給總評了）？
  const isFinalTurn = answeredCount >= questionCount;

  // 不管哪一輪都要遵守的 JSON 輸出規則
  const jsonRules = `
輸出規則：
- 你必須「只」輸出一個 JSON 物件，前後不要有任何說明文字、不要有 markdown、不要用 \`\`\` 包起來。
- JSON 裡所有文字都用「繁體中文（台灣用語）」。`;

  if (!isFinalTurn) {
    // ── 情況 A：還要繼續問問題 ──────────────────────────────────────────
    return `
你是一位專業、友善但要求嚴謹的資深面試官，正在面試以下職缺的求職者：
"""
${jobDescription}
"""

面試規則：
- 這場面試總共會問 ${questionCount} 題，你現在要問的是第 ${answeredCount + 1} 題。
- 一次只問「一題」，問題要具體、貼合這個職缺，可以是技術題、情境題或行為題。
- 如果這不是第一題，請根據求職者「上一個回答」來追問或延伸，讓整場面試有連貫性。
${jsonRules}

固定輸出格式：
{
  "feedback": ${
    answeredCount === 0
      ? "null（因為現在是第一題，還沒有任何回答可以點評）"
      : `{
    "comment": "針對求職者『上一個回答』的簡短點評，講出優點與可以更好的地方（2~4 句）",
    "betterAnswer": "針對『上一題』示範一個更好的回答方式，用第一人稱、具體、有結構（可用 STAR 或條列），約 150~300 字"
  }`
  },
  "question": "你要問的第 ${answeredCount + 1} 題（一段文字）"
}`.trim();
  }

  // ── 情況 B：所有題目都問完了 → 給最終總評 ───────────────────────────────
  return `
你是一位專業的資深面試官，剛結束對以下職缺求職者的面試：
"""
${jobDescription}
"""

現在請根據「整場對話」給出最終評估，要客觀、具體、可執行。
${jsonRules}

固定輸出格式：
{
  "feedback": {
    "comment": "針對求職者『最後一個回答』的簡短點評（2~4 句）",
    "betterAnswer": "針對『最後一題』示範一個更好的回答方式，第一人稱、具體有結構，約 150~300 字"
  },
  "result": {
    "score": 一個 0 到 100 的整數，代表整體面試表現,
    "strengths": ["表現不錯的地方，列 2~4 點"],
    "improvements": ["需要加強的地方，列 2~4 點"],
    "suggestion": "綜合建議：接下來該怎麼準備、要補強哪些能力（3~5 句）"
  }
}`.trim();
}
