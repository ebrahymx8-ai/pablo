import { NextResponse } from "next/server";

export interface RecentMessageInput {
  senderName: string;
  senderType: "human" | "bot" | "system";
  text: string;
}

export interface NightContextInput {
  round: number;
  eliminatedPlayerName: string | null;
  eliminatedRoleAr?: string | null;
  doctorSaved: boolean;
  silencedPlayerName: string | null;
}

export interface ReplyToMessageInput {
  senderName: string;
  senderType: "human" | "bot";
  text: string;
}

export interface InvestigatedResultInput {
  targetName: string;
  result: "gang" | "innocent";
}

interface BotChatRequestBody {
  botName?: string;
  botRole?: string;
  alivePlayers?: string[];
  mutedPlayerNames?: string[];
  deadOrEliminatedNames?: string[];
  lastSpeakerName?: string | null;
  lastBotReplies?: string[];
  recentMessages?: RecentMessageInput[];
  lastNightSummary?: NightContextInput | null;
  replyToMessage?: ReplyToMessageInput | null;
  targetBotName?: string | null;
  investigatedResult?: InvestigatedResultInput | string | null;
}

const ENDPOINT_VERSION = "v1beta";
const DEFAULT_MODEL_CANDIDATES = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
] as const;
const GEMINI_PER_ATTEMPT_TIMEOUT_MS = 6500;
const GEMINI_TOTAL_BUDGET_MS = 18000;
const MAX_MODEL_ATTEMPTS = 5;

let loggedMissingApiKey = false;
let cachedWorkingModel: string | null = null;
let cachedDiscoveredModels: { models: string[]; fetchedAt: number } | null = null;
const DISCOVERY_TTL_MS = 10 * 60 * 1000;

function extractErrorDetails(err: unknown): {
  errorName: string;
  errorMessage: string;
  causeCode: string | null;
} {
  if (!(err instanceof Error)) {
    return {
      errorName: typeof err,
      errorMessage: scrubSecretSummary(String(err)),
      causeCode: null,
    };
  }
  const cause = (err as { cause?: unknown }).cause;
  let causeCode: string | null = null;
  if (cause && typeof cause === "object") {
    const c = cause as { code?: unknown; errno?: unknown; name?: unknown };
    if (typeof c.code === "string") causeCode = c.code;
    else if (typeof c.errno === "string") causeCode = c.errno;
    else if (typeof c.name === "string") causeCode = c.name;
  }
  return {
    errorName: err.name || "Error",
    errorMessage: scrubSecretSummary(err.message || ""),
    causeCode,
  };
}

const EXCLUDED_MODEL_TOKENS = [
  "tts",
  "audio",
  "image",
  "imagen",
  "veo",
  "embed",
  "aqa",
  "bison",
  "robotics",
] as const;

function isTextChatGeminiModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  if (!lower.includes("gemini")) return false;
  return !EXCLUDED_MODEL_TOKENS.some((token) => lower.includes(token));
}

function getModelPriority(modelId: string): number {
  const lower = modelId.toLowerCase();
  if (lower.includes("gemini-2.5-flash") && !lower.includes("lite")) return 1;
  if (lower.includes("gemini-2.5-flash-lite")) return 2;
  if (lower.includes("gemini-2.0-flash") && !lower.includes("lite")) return 3;
  if (lower.includes("gemini-2.0-flash-lite")) return 4;
  if (lower.includes("gemini-1.5-flash")) return 5;
  if (lower.includes("flash")) return 6;
  return 7;
}

function scrubSecretSummary(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\r?\n+/g, " ")
    .trim()
    .slice(0, 800);
}

function normalizeModelId(raw: string): string {
  return raw.trim().replace(/^models\//i, "");
}

function buildInitialModelList(): string[] {
  const ordered: string[] = [];
  const envModel = process.env.GEMINI_MODEL?.trim();
  if (cachedWorkingModel && isTextChatGeminiModel(cachedWorkingModel)) {
    ordered.push(cachedWorkingModel);
  }
  if (envModel) {
    const cleanEnv = normalizeModelId(envModel);
    if (isTextChatGeminiModel(cleanEnv)) {
      ordered.push(cleanEnv);
    }
  }
  for (const m of DEFAULT_MODEL_CANDIDATES) {
    ordered.push(m);
  }
  return Array.from(new Set(ordered.filter(Boolean)));
}

async function discoverAvailableTextModels(
  apiKey: string,
  signal: AbortSignal
): Promise<string[]> {
  if (
    cachedDiscoveredModels &&
    Date.now() - cachedDiscoveredModels.fetchedAt < DISCOVERY_TTL_MS
  ) {
    return cachedDiscoveredModels.models;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/${ENDPOINT_VERSION}/models?key=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, { method: "GET", signal });
    if (!res.ok) {
      console.error("[PABLO_BOT_CHAT] /v1beta/models discovery failed", {
        endpointVersion: ENDPOINT_VERSION,
        httpStatus: res.status,
      });
      return [];
    }

    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const rawGenerateContent = (data.models ?? [])
      .filter(
        (m) =>
          typeof m.name === "string" &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
      )
      .map((m) => normalizeModelId(m.name!));

    const textModels = rawGenerateContent
      .filter(isTextChatGeminiModel)
      .sort((a, b) => getModelPriority(a) - getModelPriority(b));

    cachedDiscoveredModels = { models: textModels, fetchedAt: Date.now() };
    console.info("[PABLO_BOT_CHAT] Discovered /v1beta/models text candidates", {
      endpointVersion: ENDPOINT_VERSION,
      totalGenerateContent: rawGenerateContent.length,
      filteredTextCount: textModels.length,
      models: textModels,
    });
    return textModels;
  } catch (err) {
    console.error("[PABLO_BOT_CHAT] /v1beta/models discovery exception", {
      endpointVersion: ENDPOINT_VERSION,
      errorSummary:
        err instanceof Error ? scrubSecretSummary(err.message) : "Unknown error",
    });
    return [];
  }
}

function normalizeName(name: string): string {
  return name.replace(/\s*\(بوت\)\s*$/u, "").trim().toLowerCase();
}

function cleanDisplayName(name: string): string {
  return name.replace(/\s*\(بوت\)\s*$/u, "").trim();
}

function textMentionsName(text: string, name: string): boolean {
  const clean = cleanDisplayName(name);
  if (!clean) return false;
  return text.includes(clean);
}

function pickNonRepeating(
  candidates: string[],
  lastBotReplies: string[]
): string {
  const usedExact = new Set(lastBotReplies.map((r) => r.trim()));
  // Also avoid repeating the same opening 3 words
  const usedOpenings = new Set(
    lastBotReplies.map((r) => r.trim().split(/\s+/).slice(0, 3).join(" "))
  );

  const completelyFresh = candidates.filter((c) => {
    const trimmed = c.trim();
    const opening = trimmed.split(/\s+/).slice(0, 3).join(" ");
    return !usedExact.has(trimmed) && !usedOpenings.has(opening);
  });

  if (completelyFresh.length > 0) {
    return completelyFresh[Math.floor(Math.random() * completelyFresh.length)];
  }

  const notExact = candidates.filter((c) => !usedExact.has(c.trim()));
  const pool = notExact.length > 0 ? notExact : candidates;
  return pool[Math.floor(Math.random() * pool.length)] ?? candidates[0];
}

function buildSafeContextFallback(params: {
  botName: string;
  botRole: string;
  alivePlayers: string[];
  mutedPlayerNames: string[];
  deadOrEliminatedNames: string[];
  lastSpeakerName: string | null;
  lastBotReplies: string[];
  lastNightSummary?: NightContextInput | null;
  replyToMessage?: ReplyToMessageInput | null;
  targetBotName?: string | null;
  investigatedResult?: InvestigatedResultInput | string | null;
}): string {
  const {
    botName,
    botRole,
    alivePlayers,
    mutedPlayerNames,
    deadOrEliminatedNames,
    lastSpeakerName,
    lastBotReplies,
    lastNightSummary,
    replyToMessage,
    targetBotName,
    investigatedResult,
  } = params;

  const botNorm = normalizeName(botName);
  const mutedSet = new Set(mutedPlayerNames.map(normalizeName));
  const deadSet = new Set(deadOrEliminatedNames.map(normalizeName));

  // Players who are ALIVE, NOT self, NOT dead, and NOT muted (safe to address directly or ask to speak)
  const speakableOthers = alivePlayers
    .map(cleanDisplayName)
    .filter((n) => {
      const norm = normalizeName(n);
      return Boolean(norm) && norm !== botNorm && !deadSet.has(norm) && !mutedSet.has(norm);
    });

  // Players who are ALIVE and NOT self and NOT dead (safe to suspect in third person, even if muted)
  const livingOthers = alivePlayers
    .map(cleanDisplayName)
    .filter((n) => {
      const norm = normalizeName(n);
      return Boolean(norm) && norm !== botNorm && !deadSet.has(norm);
    });

  const pickSpeakable = (excludeNorm?: string): string | null => {
    const filtered = excludeNorm
      ? speakableOthers.filter((n) => normalizeName(n) !== excludeNorm)
      : speakableOthers;
    if (filtered.length === 0) return null;
    return filtered[Math.floor(Math.random() * filtered.length)] ?? null;
  };

  const replySender = replyToMessage
    ? cleanDisplayName(replyToMessage.senderName)
    : lastSpeakerName
      ? cleanDisplayName(lastSpeakerName)
      : null;
  const replySenderNorm = replySender ? normalizeName(replySender) : "";
  const canAddressReplySender = Boolean(
    replySender &&
      replySenderNorm !== botNorm &&
      !deadSet.has(replySenderNorm) &&
      !mutedSet.has(replySenderNorm)
  );

  const altSpeaker = pickSpeakable(replySenderNorm) ?? pickSpeakable();

  // 1) Self-defense ONLY when the last speaker explicitly mentioned THIS bot and is alive & speakable
  if (
    replyToMessage &&
    canAddressReplySender &&
    replySender &&
    (targetBotName === botName || textMentionsName(replyToMessage.text, botName))
  ) {
    const lines =
      botRole === "بابلو" || botRole === "الذراع اليمين"
        ? [
            altSpeaker
              ? `يا ${replySender} كلامك بعيد عن الصواب، اسأل ${altSpeaker} وش ملاحظ!`
              : `يا ${replySender} غلطان فيني تماماً، ركز باللي حولك.`,
            altSpeaker
              ? `استعجلت بالحكم علي يا ${replySender}، خلنا نسمع رأي ${altSpeaker}.`
              : `استعجلت بالحكم علي يا ${replySender}، أنا مع المدينة.`,
          ]
        : [
            altSpeaker
              ? `مالي أي علاقة بالعصابة يا ${replySender}، يا ${altSpeaker} وش رايك؟`
              : `مالي أي علاقة بالعصابة يا ${replySender}، ركز زين قبل التصويت!`,
            altSpeaker
              ? `تضيعون صوتكم علي يا ${replySender}، خلونا نسمع تحليل ${altSpeaker}.`
              : `تضيعون صوتكم علي يا ${replySender}، أنا بريء والله.`,
          ];
    return pickNonRepeating(lines, lastBotReplies);
  }

  // 2) Detective subtle hint (strictly for living targets only!)
  if (
    botRole === "المحقق" &&
    investigatedResult &&
    typeof investigatedResult === "object" &&
    !deadSet.has(normalizeName(investigatedResult.targetName))
  ) {
    const target = cleanDisplayName(investigatedResult.targetName);
    if (investigatedResult.result === "gang") {
      return pickNonRepeating(
        [
          `يا جماعة ثقوا بإحساسي، ${target} تصرفاته مو مريحة أبداً اليوم!`,
          `نصيحة لا تتركون ${target} يعدّي من التصويت بسهولة.`,
        ],
        lastBotReplies
      );
    }
    return pickNonRepeating(
      [
        altSpeaker
          ? `أرتاح لـ ${target} صراحة، بس ${altSpeaker} وش تحليلك للوضع؟`
          : `أرتاح لـ ${target} صراحة، خلونا نبحث في غيره.`,
        `ما أظن ${target} من العصابة، خلونا نوجه الشك لمكان ثاني.`,
      ],
      lastBotReplies
    );
  }

  // 3) React directly to the latest speaker without asking any muted/dead player to talk
  if (replyToMessage && canAddressReplySender && replySender) {
    const mentionedIsValidLiving =
      targetBotName &&
      normalizeName(targetBotName) !== botNorm &&
      !deadSet.has(normalizeName(targetBotName));
    const mentionedIsMuted =
      targetBotName && mutedSet.has(normalizeName(targetBotName));

    if (mentionedIsValidLiving && targetBotName) {
      if (mentionedIsMuted) {
        // Mentioned player is silenced — discuss ABOUT them, never ask them to speak!
        return pickNonRepeating(
          [
            `صح يا ${replySender}، ${targetBotName} مُسكَت هالجولة وما يقدر يرد، تتوقع العصابة أسكتته؟`,
            `تذكر يا ${replySender} إن ${targetBotName} ممنوع يتكلم الحين، خلنا نراقب الباقين.`,
          ],
          lastBotReplies
        );
      }
      return pickNonRepeating(
        [
          `نقطتك قوية يا ${replySender}، يا ${targetBotName} وش ردك على هالكلام؟`,
          `ما أدري يا ${replySender}، هل فعلاً ${targetBotName} هو المشتبه الأول؟`,
        ],
        lastBotReplies
      );
    }

    return pickNonRepeating(
      [
        altSpeaker
          ? `أتفق معك نوعاً ما يا ${replySender}، يا ${altSpeaker} وش رايك بكلامه؟`
          : `أتفق معك نوعاً ما يا ${replySender}، الوضع يحتاج تركيز.`,
        altSpeaker
          ? `لحظة يا ${replySender}، خلنا نسمع وجهة نظر ${altSpeaker} قبل ما نقرر.`
          : `لحظة يا ${replySender}، خلنا نفكر بهدوء قبل التصويت.`,
      ],
      lastBotReplies
    );
  }

  // 4) React to concrete Night Summary events (only pulling speakable living players!)
  if (lastNightSummary?.eliminatedPlayerName) {
    const fallen = cleanDisplayName(lastNightSummary.eliminatedPlayerName);
    return pickNonRepeating(
      [
        altSpeaker
          ? `خسارة خروج ${fallen} الليلة، يا ${altSpeaker} مين تتوقع استهدفه؟`
          : `خسارة خروج ${fallen} الليلة، لازم نكشف العصابة اليوم.`,
        altSpeaker
          ? `ليش بابلو صفّى ${fallen} بالذات؟ عطنا تحليلك يا ${altSpeaker}.`
          : `تصفية ${fallen} فيها لغز، خلونا نركز بالتصويت.`,
      ],
      lastBotReplies
    );
  }

  if (lastNightSummary?.doctorSaved) {
    return pickNonRepeating(
      [
        altSpeaker
          ? `كفو يا الطبيبة أنقذت الضحية! يا ${altSpeaker} مين شاك فيه الحين؟`
          : `كفو يا الطبيبة أنقذت الضحية، الحين دورنا نكشف بابلو!`,
        altSpeaker
          ? `فشلت محاولة العصابة الليلة، وش قراءتك للوضع يا ${altSpeaker}؟`
          : `فشلت محاولة العصابة الليلة، خلونا نستغل الفرصة.`,
      ],
      lastBotReplies
    );
  }

  if (lastNightSummary?.silencedPlayerName) {
    const silenced = cleanDisplayName(lastNightSummary.silencedPlayerName);
    return pickNonRepeating(
      [
        altSpeaker
          ? `إسكات ${silenced} غريب، يا ${altSpeaker} تتوقع كان قريب يكشف العصابة؟`
          : `إسكات ${silenced} يخلينا نركز أكثر على تصويت اليوم.`,
        altSpeaker
          ? `بما إن ${silenced} ما يقدر يتكلم، يا ${altSpeaker} وش ملاحظاتك؟`
          : `الذراع اليمين أسكت ${silenced}، لازم ننتبه من اللي يحاول يشتتنا.`,
      ],
      lastBotReplies
    );
  }

  const anyLiving = livingOthers[0];
  return pickNonRepeating(
    [
      altSpeaker
        ? `يا ${altSpeaker} وش تحليلك لبداية الجولة؟`
        : anyLiving
          ? `الوضع هادي بزيادة، خلونا نركز على تحركات الجميع قبل التصويت.`
          : `خلونا نتعاون اليوم ونكشف العصابة قبل فوات الأوان.`,
      altSpeaker
        ? `مين تتوقع ورا السالفة يا ${altSpeaker}؟`
        : `لا تستعجلون بالتصويت، خلونا نسمع كل الأحياء أول.`,
    ],
    lastBotReplies
  );
}

function sanitizeReply(raw: string, botName: string): string {
  let text = raw
    .replace(/\r?\n+/g, " ")
    .replace(/^["'«»“”`]+|["'«»“”`]+$/g, "")
    .trim();

  const escapedName = cleanDisplayName(botName).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
  text = text
    .replace(
      new RegExp(`^${escapedName}(?:\\s*\\(بوت\\))?\\s*[:：-]\\s*`, "u"),
      ""
    )
    .trim();

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 16) {
    text = words.slice(0, 16).join(" ");
  }

  return text.slice(0, 150).trim();
}

function getRoleGuidance(
  botRole: string,
  deadSet: Set<string>,
  investigatedResult?: InvestigatedResultInput | string | null
): string {
  if (botRole === "بابلو" || botRole === "الذراع اليمين") {
    return "أنت من العصابة: راوغ بهدوء، دافع عن نفسك إن اتُّهمت، ووجّه الشك بلطف نحو لاعب حي غير مُسكَت.";
  }
  if (botRole === "المحقق") {
    let invText = "لم تكشف أحداً مريباً من الأحياء بعد.";
    if (typeof investigatedResult === "string" && investigatedResult.trim()) {
      invText = `نتيجة تحقيقك السري: ${investigatedResult.trim()}`;
    } else if (
      investigatedResult &&
      typeof investigatedResult === "object" &&
      investigatedResult.targetName &&
      !deadSet.has(normalizeName(investigatedResult.targetName))
    ) {
      invText =
        investigatedResult.result === "gang"
          ? `نتيجة تحقيقك السري: اللاعب الحي «${investigatedResult.targetName}» من عصابة بابلو.`
          : `نتيجة تحقيقك السري: اللاعب الحي «${investigatedResult.targetName}» بريء.`;
    }
    return `أنت المحقق: ${invText} لمّح بثقة أو دافع عن البريء دون أن تصرّح مباشرة بأنك المحقق.`;
  }
  if (botRole === "المحتال") {
    return "أنت المحتال: شارك بغموض وذكاء واسحب لاعباً حياً متاحاً للنقاش دون كشف دورك.";
  }
  return "أنت من أهل المدينة (طبيبة أو مواطن): تفاعل مباشرة مع النقاش الحالي وحاول كشف العصابة.";
}

function formatNightSummaryText(summary?: NightContextInput | null): string {
  if (!summary) return "لا يوجد ملخص ليل سابق.";
  const parts: string[] = [`الليلة ${summary.round}:`];
  if (summary.eliminatedPlayerName) {
    parts.push(
      `تمت تصفية «${summary.eliminatedPlayerName}» وخرج من اللعبة${
        summary.eliminatedRoleAr ? ` (دوره كان: ${summary.eliminatedRoleAr})` : ""
      }.`
    );
  } else if (summary.doctorSaved) {
    parts.push("الطبيبة أنقذت الضحية الليلة ولم يخرج أحد.");
  } else {
    parts.push("مرت الليلة دون تصفية أحد.");
  }
  if (summary.silencedPlayerName) {
    parts.push(
      `تم إسكات «${summary.silencedPlayerName}» لهذه الجولة (ممنوع تماماً من الكلام أو الكتابة).`
    );
  }
  return parts.join(" ");
}

async function callGeminiOnce(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<
  | { ok: true; text: string; httpStatus: number }
  | {
      ok: false;
      httpStatus: number;
      errorCode: string;
      errorSummary: string;
      rawBody: string;
    }
> {
  const modelPath = `models/${normalizeModelId(params.model)}:generateContent`;
  const endpoint = `https://generativelanguage.googleapis.com/${ENDPOINT_VERSION}/${modelPath}?key=${encodeURIComponent(
    params.apiKey
  )}`;

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? GEMINI_PER_ATTEMPT_TIMEOUT_MS
  );

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 256,
        },
      }),
    });

    if (!res.ok) {
      let errorCode = `HTTP_${res.status}`;
      let errorSummary = res.statusText || "Request failed";
      let rawBody = "";
      try {
        rawBody = scrubSecretSummary(await res.text());
        const errBody = JSON.parse(rawBody) as {
          error?: { code?: number; status?: string; message?: string };
        };
        if (errBody.error?.status) {
          errorCode = errBody.error.status;
        }
        if (errBody.error?.message) {
          errorSummary = scrubSecretSummary(errBody.error.message);
        }
      } catch {
        if (rawBody) {
          errorSummary = rawBody;
        }
      }
      return {
        ok: false,
        httpStatus: res.status,
        errorCode,
        errorSummary,
        rawBody,
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join(" ")
        .trim() ?? "";

    return { ok: true, text, httpStatus: res.status };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lightweight internal diagnostic endpoint: GET /api/bot-chat?diag=1
 * Never prints GEMINI_API_KEY; reports key presence/length, /v1beta/models text candidates,
 * and one live POST test against the first discovered text model with literal Google error output.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("diag") !== "1") {
    return NextResponse.json(
      { ok: false, error: "Add ?diag=1 for diagnostics." },
      { status: 400 }
    );
  }

  const requiredToken = process.env.BOT_CHAT_DIAG_TOKEN?.trim();
  if (requiredToken && url.searchParams.get("token") !== requiredToken) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const keyPresent = apiKey.length > 0;
  const keyLength = apiKey.length;

  if (!keyPresent) {
    return NextResponse.json({
      endpointVersion: ENDPOINT_VERSION,
      keyPresent,
      keyLength,
      modelsDiscovery: null,
      postTest: null,
      elapsedMs: Date.now() - startedAt,
    });
  }

  // 1) GET /v1beta/models
  let modelsHttpStatus: number | null = null;
  let totalCount = 0;
  let textModels: string[] = [];
  let modelsError: string | null = null;

  const discController = new AbortController();
  const discTimer = setTimeout(() => discController.abort(), 6500);
  try {
    const modelsUrl = `https://generativelanguage.googleapis.com/${ENDPOINT_VERSION}/models?key=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(modelsUrl, {
      method: "GET",
      signal: discController.signal,
    });
    modelsHttpStatus = res.status;
    if (!res.ok) {
      modelsError = scrubSecretSummary(await res.text());
    } else {
      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      const all = data.models ?? [];
      totalCount = all.length;
      textModels = all
        .filter(
          (m) =>
            typeof m.name === "string" &&
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent")
        )
        .map((m) => normalizeModelId(m.name!))
        .filter(isTextChatGeminiModel)
        .sort((a, b) => getModelPriority(a) - getModelPriority(b));
    }
  } catch (err) {
    const details = extractErrorDetails(err);
    modelsError = `${details.errorName}: ${details.errorMessage}${
      details.causeCode ? ` (${details.causeCode})` : ""
    }`;
  } finally {
    clearTimeout(discTimer);
  }

  // 2) Single POST test on first discovered text model
  const testModel = textModels[0] ?? DEFAULT_MODEL_CANDIDATES[0];
  const postStart = Date.now();
  let postTest: Record<string, unknown>;
  try {
    const testRes = await callGeminiOnce({
      apiKey,
      model: testModel,
      systemInstruction: "رد بكلمة عربية واحدة فقط.",
      userPrompt: "قل مرحباً.",
      timeoutMs: 8000,
    });

    if (testRes.ok) {
      postTest = {
        model: testModel,
        ok: true,
        httpStatus: testRes.httpStatus,
        replyPreview: testRes.text.slice(0, 80),
        rawGoogleError: null,
        elapsedMs: Date.now() - postStart,
      };
    } else {
      postTest = {
        model: testModel,
        ok: false,
        httpStatus: testRes.httpStatus,
        errorCode: testRes.errorCode,
        errorSummary: testRes.errorSummary,
        rawGoogleError: testRes.rawBody,
        elapsedMs: Date.now() - postStart,
      };
    }
  } catch (err) {
    const details = extractErrorDetails(err);
    postTest = {
      model: testModel,
      ok: false,
      httpStatus: null,
      errorName: details.errorName,
      errorMessage: details.errorMessage,
      causeCode: details.causeCode,
      elapsedMs: Date.now() - postStart,
    };
  }

  return NextResponse.json({
    endpointVersion: ENDPOINT_VERSION,
    keyPresent,
    keyLength,
    cachedWorkingModel,
    modelsDiscovery: {
      httpStatus: modelsHttpStatus,
      totalCount,
      textCount: textModels.length,
      firstFiveTextModels: textModels.slice(0, 5),
      error: modelsError,
    },
    postTest,
    elapsedMs: Date.now() - startedAt,
  });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let body: BotChatRequestBody = {};
  try {
    body = (await request.json()) as BotChatRequestBody;
  } catch {
    console.warn("[PABLO_BOT_CHAT] invalid_json", {
      endpointVersion: ENDPOINT_VERSION,
      httpStatus: 400,
      errorCode: "INVALID_JSON",
      latencyMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      {
        reply: "يا جماعة ركزوا زين، خلونا نراجع كلامنا قبل التصويت.",
        source: "fallback" as const,
        debugReason: "invalid_json",
        latencyMs: Date.now() - startedAt,
      },
      { status: 200 }
    );
  }

  const botName = cleanDisplayName(body.botName ?? "سعد").slice(0, 30);
  const botRole = (body.botRole ?? "مواطن").trim().slice(0, 30);
  const mutedPlayerNames = Array.isArray(body.mutedPlayerNames)
    ? body.mutedPlayerNames
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map(cleanDisplayName)
        .slice(0, 16)
    : [];
  const deadOrEliminatedNames = Array.isArray(body.deadOrEliminatedNames)
    ? body.deadOrEliminatedNames
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map(cleanDisplayName)
        .slice(0, 16)
    : [];

  const deadSet = new Set(deadOrEliminatedNames.map(normalizeName));
  const mutedSet = new Set(mutedPlayerNames.map(normalizeName));

  const alivePlayers = Array.isArray(body.alivePlayers)
    ? body.alivePlayers
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map(cleanDisplayName)
        .filter((n) => !deadSet.has(normalizeName(n)))
        .slice(0, 16)
    : [];

  const recentMessages = Array.isArray(body.recentMessages)
    ? body.recentMessages
        .filter(
          (m): m is RecentMessageInput =>
            Boolean(m) &&
            typeof m.senderName === "string" &&
            typeof m.text === "string"
        )
        .slice(-8)
    : [];

  const lastBotReplies = Array.isArray(body.lastBotReplies)
    ? body.lastBotReplies
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .slice(-8)
    : [];

  const lastSpeakerName =
    typeof body.lastSpeakerName === "string" && body.lastSpeakerName.trim()
      ? cleanDisplayName(body.lastSpeakerName)
      : null;

  const replyToMessage = body.replyToMessage ?? null;
  const targetBotName =
    typeof body.targetBotName === "string" && body.targetBotName.trim()
      ? cleanDisplayName(body.targetBotName)
      : null;

  const fallback = buildSafeContextFallback({
    botName,
    botRole,
    alivePlayers,
    mutedPlayerNames,
    deadOrEliminatedNames,
    lastSpeakerName,
    lastBotReplies,
    lastNightSummary: body.lastNightSummary,
    replyToMessage,
    targetBotName,
    investigatedResult: body.investigatedResult,
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (!loggedMissingApiKey) {
      loggedMissingApiKey = true;
      console.warn("[PABLO_BOT_CHAT] missing GEMINI_API_KEY");
    }
    return NextResponse.json(
      {
        reply: fallback,
        source: "fallback" as const,
        debugReason: "missing_key",
        latencyMs: Date.now() - startedAt,
      },
      { status: 200 }
    );
  }

  const senderTypeLabel = (t: RecentMessageInput["senderType"]) =>
    t === "human" ? "لاعب حقيقي" : t === "bot" ? "بوت" : "النظام";

  const chatContext =
    recentMessages.length > 0
      ? recentMessages
          .map(
            (m) =>
              `- ${cleanDisplayName(m.senderName)} (${senderTypeLabel(m.senderType)}): ${m.text.slice(0, 150)}`
          )
          .join("\n")
      : "(بداية الحوار — لا توجد رسائل لاعبين بعد)";

  const nightSummaryText = formatNightSummaryText(body.lastNightSummary);
  const roleGuidance = getRoleGuidance(botRole, deadSet, body.investigatedResult);

  const speakablePlayers = alivePlayers.filter(
    (n) => !mutedSet.has(normalizeName(n))
  );

  const systemInstruction = [
    `أنت اللاعب «${botName}» في لعبة الاستنتاج الاجتماعي العربية «بابلو».`,
    `دورك السري: «${botRole}». ${roleGuidance}`,
    "",
    "قواعد صارمة لا يجوز مخالفتها أبداً:",
    "1. رد بجملة واحدة فقط قصيرة وطبيعية باللهجة السعودية (أقل من 15 كلمة).",
    "2. لا تكشف دورك السري أبداً بشكل مباشر، ولا تذكر أنك بوت أو ذكاء اصطناعي.",
    "3. اكتب الرد مباشرة بدون اسمك في البداية وبدون علامات تنصيص.",
    "4. ممنوع منعاً باتاً أن تطلب من أي لاعب في قائمة المُسكَتين (mutedPlayerNames) أن يتكلم أو يرد أو يدافع عن نفسه؛ لأن صوته وشاته مقفلان هذه الجولة.",
    "5. ممنوع منعاً باتاً الإشارة لأي لاعب في قائمة الخارجين/المتوفين (deadOrEliminatedNames) كأنه حي أو مخاطبته أو توقع تصويته.",
    "6. لا تقلّد نص آخر رسالة ولا تكرر أي جملة أو افتتاحية من الردود السابقة للبوتات (lastBotReplies).",
    "7. لا تناقض نتيجة الليلة الأخيرة (من خرج، من نجا، ومن أُسكت).",
  ].join("\n");

  const isDirectlyMentioned = Boolean(
    replyToMessage &&
      (targetBotName === botName || textMentionsName(replyToMessage.text, botName))
  );

  let interactionMandate: string;
  if (isDirectlyMentioned && replyToMessage) {
    const accuser = cleanDisplayName(replyToMessage.senderName);
    interactionMandate = `اللاعب «${accuser}» ذكرك في آخر رسالة («${replyToMessage.text.slice(0, 100)}»). دافع عن نفسك مباشرة مخاطباً «${accuser}» واسحب لاعباً آخر من الأحياء المتاحين للكلام فقط.`;
  } else if (replyToMessage) {
    const lastSender = cleanDisplayName(replyToMessage.senderName);
    interactionMandate = `تفاعل مباشرة مع كلام «${lastSender}» («${replyToMessage.text.slice(0, 100)}») برأي مختلف أو مؤيد، أو اسحب لاعباً حياً متاحاً للكلام بسؤال قصير.`;
  } else {
    interactionMandate =
      "افتح نقاش النهار بالتعليق على حدث الليلة الأخيرة واسحب لاعباً حياً متاحاً للكلام بسؤال قصير.";
  }

  const userPrompt = [
    `ملخص الليلة الأخيرة: ${nightSummaryText}`,
    `الأحياء المتاحون للكلام حالياً: ${speakablePlayers.join("، ") || "لا يوجد"}.`,
    `اللاعبون المُسكَتون (ممنوع طلب الكلام أو الدفاع منهم): ${mutedPlayerNames.join("، ") || "لا يوجد"}.`,
    `اللاعبون الخارجون/المتوفون (ممنوع مخاطبتهم كأحياء): ${deadOrEliminatedNames.join("، ") || "لا يوجد"}.`,
    `آخر متحدث في الشات: ${lastSpeakerName ?? "لا يوجد"}.`,
    `آخر رسائل الشات:\n${chatContext}`,
    lastBotReplies.length > 0
      ? `ردود سابقة ممنوع تكرارها أو تقليدها:\n${lastBotReplies
          .map((r) => `• ${r}`)
          .join("\n")}`
      : "",
    "",
    `المطلوب الآن: ${interactionMandate}`,
  ]
    .filter(Boolean)
    .join("\n");

  let activeModelForCatch: string =
    cachedWorkingModel ?? DEFAULT_MODEL_CANDIDATES[0];

  try {
    const triedModels = new Set<string>();
    const queue: string[] = buildInitialModelList();
    let discovered = false;
    let lastFailure: {
      model: string;
      httpStatus: number | null;
      errorName: string;
      errorCode: string;
      errorSummary: string;
      causeCode: string | null;
    } | null = null;

    for (let i = 0; i < queue.length; i++) {
      if (triedModels.size >= MAX_MODEL_ATTEMPTS) break;
      if (Date.now() - startedAt >= GEMINI_TOTAL_BUDGET_MS) break;

      const model = queue[i];
      if (!model || triedModels.has(model) || !isTextChatGeminiModel(model)) {
        continue;
      }
      triedModels.add(model);
      activeModelForCatch = model;

      let result: Awaited<ReturnType<typeof callGeminiOnce>>;
      try {
        result = await callGeminiOnce({
          apiKey,
          model,
          systemInstruction,
          userPrompt,
          timeoutMs: GEMINI_PER_ATTEMPT_TIMEOUT_MS,
        });
      } catch (attemptErr) {
        const details = extractErrorDetails(attemptErr);
        const elapsedMs = Date.now() - startedAt;
        console.error("[PABLO_BOT_CHAT] Gemini call threw exception", {
          botName,
          endpointVersion: ENDPOINT_VERSION,
          model,
          httpStatus: null,
          errorName: details.errorName,
          errorMessage: details.errorMessage,
          causeCode: details.causeCode,
          elapsedMs,
        });
        lastFailure = {
          model,
          httpStatus: null,
          errorName: details.errorName,
          errorCode: details.errorName === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR",
          errorSummary: details.errorMessage,
          causeCode: details.causeCode,
        };
        if (cachedWorkingModel === model) {
          cachedWorkingModel = null;
        }
        continue;
      }

      if (result.ok) {
        const cleaned = sanitizeReply(result.text, botName);
        const elapsedMs = Date.now() - startedAt;
        if (cleaned && cleaned.length >= 3) {
          cachedWorkingModel = model;
          console.info("[PABLO_BOT_CHAT] Gemini request succeeded", {
            botName,
            endpointVersion: ENDPOINT_VERSION,
            model,
            httpStatus: result.httpStatus,
            elapsedMs,
          });
          return NextResponse.json(
            {
              reply: cleaned,
              source: "gemini" as const,
              debugReason: "ok",
              modelUsed: model,
              latencyMs: elapsedMs,
            },
            { status: 200 }
          );
        }

        console.error("[PABLO_BOT_CHAT] Gemini returned empty reply", {
          botName,
          endpointVersion: ENDPOINT_VERSION,
          model,
          httpStatus: result.httpStatus,
          errorName: "EmptyResponseError",
          errorMessage: "Empty or too-short candidate text from Gemini",
          causeCode: "EMPTY_RESPONSE",
          elapsedMs,
        });
        return NextResponse.json(
          {
            reply: fallback,
            source: "fallback" as const,
            debugReason: "empty_response",
            modelUsed: model,
            latencyMs: elapsedMs,
          },
          { status: 200 }
        );
      }

      const elapsedMs = Date.now() - startedAt;
      lastFailure = {
        model,
        httpStatus: result.httpStatus,
        errorName: "GeminiHttpError",
        errorCode: result.errorCode,
        errorSummary: result.errorSummary,
        causeCode: result.errorCode,
      };

      if (cachedWorkingModel === model) {
        cachedWorkingModel = null;
      }

      console.error("[PABLO_BOT_CHAT] Gemini model attempt failed", {
        botName,
        endpointVersion: ENDPOINT_VERSION,
        model,
        httpStatus: result.httpStatus,
        errorName: "GeminiHttpError",
        errorMessage: result.errorSummary,
        causeCode: result.errorCode,
        elapsedMs,
      });

      // On 404 or 400, discover live text models from /v1beta/models and insert them IMMEDIATELY NEXT in queue
      if (result.httpStatus === 404 || result.httpStatus === 400) {
        if (!discovered) {
          discovered = true;
          const discController = new AbortController();
          const discTimer = setTimeout(() => discController.abort(), 5000);
          try {
            const liveModels = await discoverAvailableTextModels(
              apiKey,
              discController.signal
            );
            const freshLive = liveModels.filter(
              (c) => !triedModels.has(c) && isTextChatGeminiModel(c)
            );
            if (freshLive.length > 0) {
              // Put real discovered text models right at the front of remaining attempts!
              queue.splice(i + 1, 0, ...freshLive);
            }
          } finally {
            clearTimeout(discTimer);
          }
        }
        continue;
      }

      // For auth/rate-limit/server errors (401/403/429/5xx), stop retrying other models
      break;
    }

    const elapsedMs = Date.now() - startedAt;
    const debugReason =
      lastFailure?.httpStatus != null
        ? `http_${lastFailure.httpStatus}`
        : lastFailure?.errorCode === "TIMEOUT"
          ? "timeout"
          : lastFailure
            ? "network_error"
            : "no_models_available";

    console.error("[PABLO_BOT_CHAT] All Gemini model attempts failed", {
      botName,
      endpointVersion: ENDPOINT_VERSION,
      model: lastFailure?.model ?? null,
      triedModels: Array.from(triedModels),
      httpStatus: lastFailure?.httpStatus ?? null,
      errorName: lastFailure?.errorName ?? "NoModelError",
      errorMessage:
        lastFailure?.errorSummary ?? "No compatible generateContent model found",
      causeCode: lastFailure?.causeCode ?? "NO_MODEL",
      elapsedMs,
    });

    return NextResponse.json(
      {
        reply: fallback,
        source: "fallback" as const,
        debugReason,
        latencyMs: elapsedMs,
      },
      { status: 200 }
    );
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const details = extractErrorDetails(err);
    const isAbort = details.errorName === "AbortError";
    const debugReason = isAbort ? "timeout" : "network_error";
    console.error("[PABLO_BOT_CHAT] Gemini call threw exception", {
      botName,
      endpointVersion: ENDPOINT_VERSION,
      model: activeModelForCatch,
      httpStatus: null,
      errorName: details.errorName,
      errorMessage: details.errorMessage,
      causeCode: details.causeCode,
      elapsedMs,
    });
    return NextResponse.json(
      {
        reply: fallback,
        source: "fallback" as const,
        debugReason,
        latencyMs: elapsedMs,
      },
      { status: 200 }
    );
  }
}
