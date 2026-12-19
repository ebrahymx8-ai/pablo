import { NextResponse } from "next/server";

interface RecentMessageInput {
  senderName: string;
  text: string;
}

interface InvestigatedResultInput {
  targetName: string;
  result: "gang" | "innocent";
}

interface BotChatRequestBody {
  botName?: string;
  botRole?: string;
  alivePlayers?: string[];
  recentMessages?: RecentMessageInput[];
  investigatedResult?: InvestigatedResultInput | string | null;
}

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 6500;

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)] ?? items[0];
}

function buildFallbackReply(params: {
  botName: string;
  botRole: string;
  alivePlayers: string[];
  investigatedResult?: InvestigatedResultInput | string | null;
}): string {
  const others = params.alivePlayers.filter(
    (n) => n.trim() && n.trim() !== params.botName.trim()
  );
  const randomOther = others.length > 0 ? pickRandom(others) : "أحدكم";

  if (params.botRole === "بابلو" || params.botRole === "الذراع اليمين") {
    return pickRandom([
      `والله يا جماعة أحس ${randomOther} ساكت بزيادة اليوم، وش السالفة؟`,
      `أنا ماشي معاكم بس عيني على ${randomOther} بصراحة.`,
      `لا تضيعون التصويت، ركزوا على ${randomOther} تحركاته غريبة شوي.`,
      `يا عيال هدّوا اللعب، خلونا نسمع وش عند ${randomOther} أول.`,
    ]);
  }

  if (params.botRole === "المحقق") {
    if (
      params.investigatedResult &&
      typeof params.investigatedResult === "object"
    ) {
      if (params.investigatedResult.result === "gang") {
        return `اسمعوا مني، ${params.investigatedResult.targetName} عليه علامة استفهام كبيرة اليوم!`;
      }
      return `أشوف إن ${params.investigatedResult.targetName} ماله دخل، خلونا ندور غيره.`;
    }
    return pickRandom([
      `عندي إحساس قوي إن واحد من اللي ساكتين هو ورا السالفة.`,
      `لا تستعجلون، خلونا نراقب كلام ${randomOther} زين.`,
    ]);
  }

  return pickRandom([
    `والله الجو مشحون اليوم، مين تتوقعون بابلو يا جماعة؟`,
    `أحس اللي يتكلم كثير يحاول يشتتنا، وش رايكم في ${randomOther}؟`,
    `يا جماعة اللي ساكت للحين لازم يتكلم قبل التصويت!`,
    `أنا بريء والله، خلونا نركز زين عشان ما نضيع صوتنا.`,
  ]);
}

function sanitizeReply(raw: string, botName: string): string {
  let text = raw
    .replace(/\r?\n+/g, " ")
    .replace(/^["'«»“”]+|["'«»“”]+$/g, "")
    .trim();

  // Strip accidental "botName:" prefix if model includes it
  const escapedName = botName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  text = text.replace(new RegExp(`^${escapedName}\\s*[:：-]\\s*`), "").trim();

  // Keep it crisp and punchy (max ~18 words so a single 15-word Saudi sentence stays intact)
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 18) {
    text = words.slice(0, 18).join(" ");
  }

  return text.slice(0, 160).trim();
}

function getRoleGuidance(
  botRole: string,
  investigatedResult?: InvestigatedResultInput | string | null
): string {
  if (botRole === "بابلو" || botRole === "الذراع اليمين") {
    return "أنت من العصابة: راوغ بذكاء، اظهر بمظهر البريء، ووجّه الشك بلطف وبدون مبالغة نحو لاعب حي آخر.";
  }
  if (botRole === "المحقق") {
    let invText = "لم تكشف أحداً مريباً بعد.";
    if (typeof investigatedResult === "string" && investigatedResult.trim()) {
      invText = `نتيجة تحقيقك السري: ${investigatedResult.trim()}`;
    } else if (
      investigatedResult &&
      typeof investigatedResult === "object" &&
      investigatedResult.targetName
    ) {
      invText =
        investigatedResult.result === "gang"
          ? `نتيجة تحقيقك السري: اللاعب «${investigatedResult.targetName}» من عصابة بابلو.`
          : `نتيجة تحقيقك السري: اللاعب «${investigatedResult.targetName}» بريء.`;
    }
    return `أنت المحقق: ${invText} لمّح بذكاء أو دافع عن البريء بناءً على نتيجتك دون أن تقول صراحةً إنك المحقق.`;
  }
  if (botRole === "المحتال") {
    return "أنت المحتال: شارك بغموض وعفوية وشكّ في من يتحدث كثيراً أو يصمت طويلاً دون كشف دورك.";
  }
  return "أنت مع أهل المدينة (طبيبة أو مواطن): تفاعل بعفوية وحماس وشكّ في من يتحدث كثيراً أو يلتزم الصمت.";
}

export async function POST(request: Request) {
  let body: BotChatRequestBody = {};
  try {
    body = (await request.json()) as BotChatRequestBody;
  } catch {
    return NextResponse.json(
      { reply: "يا جماعة ركزوا زين قبل التصويت!" },
      { status: 200 }
    );
  }

  const botName = (body.botName ?? "سعد").trim().slice(0, 30);
  const botRole = (body.botRole ?? "مواطن").trim().slice(0, 30);
  const alivePlayers = Array.isArray(body.alivePlayers)
    ? body.alivePlayers
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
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

  const fallback = buildFallbackReply({
    botName,
    botRole,
    alivePlayers,
    investigatedResult: body.investigatedResult,
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ reply: fallback }, { status: 200 });
  }

  const chatContext =
    recentMessages.length > 0
      ? recentMessages
          .map((m) => `${m.senderName}: ${m.text.slice(0, 140)}`)
          .join("\n")
      : "(بداية النقاش، لم يكتب أحد رسالة بعد)";

  const roleGuidance = getRoleGuidance(botRole, body.investigatedResult);

  const prompt = [
    `أنت لاعب اسمك «${botName}» في لعبة الاستنتاج الاجتماعي العربية «بابلو» (شبيهة بمافيا).`,
    `دورك السري الحالي: «${botRole}».`,
    `تعليمات دورك: ${roleGuidance}`,
    `اللاعبون الأحياء حالياً: ${alivePlayers.join("، ") || "غير محدد"}.`,
    `آخر رسائل شات النهار:\n${chatContext}`,
    "",
    "القواعد الإلزامية للرد:",
    "1. رد بجملة واحدة فقط قصيرة وعفوية باللهجة السعودية (لا تتجاوز 15 كلمة).",
    "2. لا تكشف دورك السري أبداً بشكل مباشر، ولا تذكر أنك بوت أو ذكاء اصطناعي.",
    "3. لا تكتب اسمك في بداية الرسالة ولا تضع علامات تنصيص أو شروحات.",
    "4. تفاعل بشكل طبيعي مع آخر الرسائل إن وُجدت، وإلا افتح النقاش بجملة عفوية.",
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 80,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ reply: fallback }, { status: 200 });
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join(" ")
        .trim() ?? "";

    const cleaned = sanitizeReply(rawText, botName);
    if (!cleaned || cleaned.length < 3) {
      return NextResponse.json({ reply: fallback }, { status: 200 });
    }

    return NextResponse.json({ reply: cleaned }, { status: 200 });
  } catch {
    return NextResponse.json({ reply: fallback }, { status: 200 });
  } finally {
    clearTimeout(timeout);
  }
}
