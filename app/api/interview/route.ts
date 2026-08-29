// ────────────────────────────────────────────────────────────────────────────
// app/api/interview/route.ts   ──   POST /api/interview
//
// 這是一支「Route Handler」。在 App Router 裡，只要某個資料夾底下有 route.ts，
// 那個路徑就變成一支 API endpoint（後端）。這個檔案在 app/api/interview/ 底下，
// 所以它對應到的網址就是 /api/interview。
//
// 金鑰模式：BYOK（Bring Your Own Key，自帶金鑰）
//   本服務「不提供」OpenAI 金鑰，也不從伺服器環境變數讀。
//   使用者在前端自己輸入金鑰 → 存在他自己的瀏覽器 localStorage →
//   每次呼叫這支 API 時，用 request header「x-openai-key」把金鑰帶上來。
//   我們這支 API 只是「代呼叫」OpenAI：拿了金鑰用完就丟，不記錄、不儲存。
//
// 為什麼還是要經過我們的後端，而不是瀏覽器直接打 OpenAI？
//   1. 組 prompt、算進度、防呆解析 JSON 這些邏輯集中在一處比較好維護。
//   2. 瀏覽器直接跨網域打 OpenAI 會有 CORS 問題，由後端轉一手最單純。
//
// 這支 API 做的事（每次請求都重跑一遍）：
//   1. 讀前端送來的「職缺描述 + 題數 + 目前對話」並驗證
//   2. 從 header 拿使用者的金鑰
//   3. 算出使用者「已回答幾題」，決定這一輪要「出題」還是「給總評」
//   4. 組 system prompt + 對話，呼叫 OpenAI
//   5. 把 OpenAI 回的 JSON 整理成前端要的固定格式，回傳
// ────────────────────────────────────────────────────────────────────────────

import {
  buildSystemPrompt,
  type ChatMessage,
  type InterviewRequest,
  type InterviewResponse,
} from "@/lib/interview";

// 這支 API 每次都要即時呼叫 OpenAI，沒有東西可以事先快取，
// 所以標記成「強制動態」——不要被 Next.js 拿去做靜態最佳化。
export const dynamic = "force-dynamic";

// OpenAI 的 Chat Completions API 位址
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

// 要用哪個模型。預設 gpt-4o-mini（便宜、速度快、對這個任務夠用）；
// 這不是機密，所以仍放在環境變數，想換模型改 .env.local 的 OPENAI_MODEL 即可。
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

export async function POST(request: Request) {
  // ── 1. 讀取並驗證前端送來的 request body ───────────────────────────────
  let body: InterviewRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "request body 不是合法的 JSON" }, { status: 400 });
  }

  const jobDescription = (body.jobDescription || "").trim();
  const questionCount = Number(body.questionCount);
  const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];

  if (!jobDescription) {
    return Response.json({ error: "請提供職缺描述" }, { status: 400 });
  }
  // 題數限制在 1~20：太多題一方面沒必要，一方面會燒很多 token。
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 20) {
    return Response.json({ error: "題數請介於 1 到 20 之間" }, { status: 400 });
  }

  // ── 2. 從 request header 拿使用者自帶的金鑰（BYOK）─────────────────────
  // 前端會把金鑰放在自訂 header「x-openai-key」。
  // 這裡不碰 process.env.OPENAI_API_KEY —— 金鑰完全由使用者提供。
  const apiKey = request.headers.get("x-openai-key")?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          "尚未提供 OpenAI API 金鑰。請點畫面右上角的「🔑 金鑰」，填入你自己的 OpenAI 金鑰後再試。",
      },
      { status: 401 }, // 401 = 未授權，前端可據此提示使用者去設定
    );
  }

  // ── 3. 算出「使用者已經回答了幾題」────────────────────────────────────
  // 對話陣列裡，每一則 role === "user" 就代表使用者回答過一次。
  // 這個數字是整個流程的「進度指標」：
  //   answeredCount <  questionCount  → 還要繼續出題
  //   answeredCount >= questionCount  → 該給最終總評了
  const answeredCount = messages.filter((m) => m.role === "user").length;
  const isFinalTurn = answeredCount >= questionCount;

  // ── 4. 組出要送給 OpenAI 的訊息陣列 ─────────────────────────────────────
  // 結構：[ system 規則 , ...到目前為止的完整對話 ]
  // system prompt 會依 answeredCount 動態產生（出題版 vs. 總評版）。
  const systemPrompt = buildSystemPrompt(jobDescription, questionCount, answeredCount);
  const openaiMessages = [{ role: "system", content: systemPrompt }, ...messages];

  // ── 5. 呼叫 OpenAI ───────────────────────────────────────────────────
  let openaiRes: Response;
  try {
    openaiRes = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // 用 Bearer token 的方式帶上金鑰
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: openaiMessages,
        temperature: 0.7, // 0~2，越高越有創意/發散；0.7 是問答場景常見值
        // 關鍵：要求模型「一定回傳 JSON 物件」。
        // 有了這個，我們後面 JSON.parse 幾乎不會失敗。
        response_format: { type: "json_object" },
      }),
    });
  } catch (err) {
    // 連線層級的錯誤（斷網、DNS…）
    return Response.json(
      { error: "無法連線到 OpenAI", detail: String(err) },
      { status: 502 },
    );
  }

  // OpenAI 回非 2xx（金鑰錯、額度用完、模型名稱打錯…）
  if (!openaiRes.ok) {
    const detail = await openaiRes.text();
    return Response.json(
      { error: `OpenAI 回應錯誤（HTTP ${openaiRes.status}）`, detail },
      { status: 502 },
    );
  }

  // ── 6. 解析 OpenAI 的回覆 ────────────────────────────────────────────
  // OpenAI 回傳的結構大致是：
  //   { choices: [ { message: { content: "<一段字串>" } } ], ... }
  // 我們真正要的 JSON，是藏在那個 content 字串「裡面」，所以要 parse 兩次的感覺：
  //   先 openaiRes.json() 拿到外層，再 JSON.parse(content) 拿到 AI 產的內容。
  const completion = await openaiRes.json();
  const rawContent: string = completion.choices?.[0]?.message?.content ?? "";

  // AI 產出的原始物件。欄位全部設成「可有可無」，下面第 7 步再逐一防呆補預設值。
  let parsed: {
    feedback?: InterviewResponse["feedback"];
    question?: string;
    result?: {
      score?: unknown;
      strengths?: string[];
      improvements?: string[];
      suggestion?: string;
    };
  };
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    return Response.json(
      { error: "OpenAI 沒有回傳合法 JSON", detail: rawContent },
      { status: 502 },
    );
  }

  // ── 7. 整理成前端要的固定格式再回傳 ──────────────────────────────────
  // 不直接把 AI 的輸出丟回前端，是為了「防呆」：欄位缺了就補預設值，
  // 前端的型別（InterviewResponse）才能一直成立。
  const feedback = parsed.feedback ?? null;

  let payload: InterviewResponse;
  if (isFinalTurn) {
    // 最後一輪：回總評
    const r = parsed.result ?? {};
    payload = {
      type: "result",
      feedback,
      result: {
        score: Number(r.score) || 0,
        strengths: r.strengths ?? [],
        improvements: r.improvements ?? [],
        suggestion: r.suggestion ?? "",
      },
    };
  } else {
    // 面試中：回下一題
    payload = {
      type: "question",
      questionNumber: answeredCount + 1,
      question: parsed.question ?? "",
      feedback,
    };
  }

  return Response.json(payload);
}
