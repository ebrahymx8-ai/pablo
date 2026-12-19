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
  recentMessages?: RecentMessageInput[];
  lastNightSummary?: NightContextInput | null;
  replyToMessage?: ReplyToMessageInput | null;
  targetBotName?: string | null;
  previousBotReplies?: string[];
  investigatedResult?: InvestigatedResultInput | string | null;
}

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 7000;

function pickNonRepeating(
  candidates: string[],
  previousReplies: string[]
): string {
  const prevSet = new Set(previousReplies.map((r) => r.trim()));
  const fresh = candidates.filter((c) => !prevSet.has(c.trim()));
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[Math.floor(Math.random() * pool.length)] ?? candidates[0];
}

function cleanDisplaySender(senderName: string): string {
  return senderName.replace(/\s*\(بوت\)\s*$/u, "").trim();
}

function textMentionsName(text: string, name: string): boolean {
  const cleanName = name.trim();
  if (!cleanName) return false;
  return text.includes(cleanName);
}

function buildContextAwareFallback(params: {
  botName: string;
  botRole: string;
  alivePlayers: string[];
  lastNightSummary?: NightContextInput | null;
  replyToMessage?: ReplyToMessageInput | null;
  targetBotName?: string | null;
  previousBotReplies: string[];
  investigatedResult?: InvestigatedResultInput | string | null;
}): string {
  const {
    botName,
    botRole,
    alivePlayers,
    lastNightSummary,
    replyToMessage,
    targetBotName,
    previousBotReplies,
    investigatedResult,
  } = params;

  const others = alivePlayers.filter(
    (n) => n.trim() && n.trim() !== botName.trim()
  );
  const randomOther =
    others.length > 0
      ? others[Math.floor(Math.random() * others.length)]
      : "واحد منكم";

  const replySender = replyToMessage
    ? cleanDisplaySender(replyToMessage.senderName)
    : null;

  // 1) Direct self-defense if the last message mentioned/accused THIS bot
  if (
    replyToMessage &&
    replySender &&
    replySender !== botName &&
    (targetBotName === botName || textMentionsName(replyToMessage.text, botName))
  ) {
    if (botRole === "بابلو" || botRole === "الذراع اليمين") {
      return pickNonRepeating(
        [
          `يا ${replySender} ليش تحطها براسي؟ شف ${randomOther} ساكت للحين!`,
          `شدعوة يا ${replySender}! أنا بريء، اسأل ${randomOther} وش عنده.`,
          `لا تلف السالفة علي يا ${replySender}، كلامك نفسه يشككني فيك!`,
        ],
        previousBotReplies
      );
    }
    return pickNonRepeating(
      [
        `حرام عليك يا ${replySender} أنا بريء! ليش ما تسأل ${randomOther}؟`,
        `يا ${replySender} غلطان فيني، ركز معي وخلنا نشوف رأي ${randomOther}.`,
        `لا تضيعون صوتكم علي يا ${replySender}، وش دليلك أصلاً؟`,
      ],
      previousBotReplies
    );
  }

  // 2) Detective subtle hint if they have a result
  if (
    botRole === "المحقق" &&
    investigatedResult &&
    typeof investigatedResult === "object"
  ) {
    if (investigatedResult.result === "gang") {
      return pickNonRepeating(
        [
          `يا جماعة ثقوا فيني، ${investigatedResult.targetName} عليه حركات مو مريحة أبداً!`,
          `نصيحة لا تتركون ${investigatedResult.targetName} يمر بسلام اليوم.`,
        ],
        previousBotReplies
      );
    }
    return pickNonRepeating(
      [
        `أحس ${investigatedResult.targetName} ماله شغل، خلونا نسأل ${randomOther}.`,
        `خلوا ${investigatedResult.targetName} على جنب، وش تفسيرك يا ${randomOther}؟`,
      ],
      previousBotReplies
    );
  }

  // 3) React directly to another player's message or accusation
  if (replyToMessage && replySender && replySender !== botName) {
    const mentionedTarget =
      targetBotName && targetBotName !== botName ? targetBotName : null;

    if (mentionedTarget) {
      return pickNonRepeating(
        [
          `معك حق يا ${replySender}، يا ${mentionedTarget} دافع عن نفسك الحين!`,
          `ما أدري يا ${replySender}، ليش متأكد من ${mentionedTarget} كذا؟`,
          `يا ${mentionedTarget} سمعت كلام ${replySender}؟ وش ردك عليه؟`,
        ],
        previousBotReplies
      );
    }

    return pickNonRepeating(
      [
        `كلامك فيه وجهة نظر يا ${replySender}، بس ${randomOther} ما سمعنا صوته!`,
        `لحظة يا ${replySender}، ليش مستعجل؟ خلنا نسمع رأي ${randomOther} أول.`,
        `وش قصدك يا ${replySender}؟ تقصد إن ${randomOther} ورا الموضوع؟`,
      ],
      previousBotReplies
    );
  }

  // 4) React to the concrete Night Summary event
  if (lastNightSummary?.eliminatedPlayerName) {
    const fallen = lastNightSummary.eliminatedPlayerName;
    return pickNonRepeating(
      [
        `راحت على ${fallen} الليلة! يا ${randomOther} مين تتوقع غدر فيه؟`,
        `تصفية ${fallen} فيها إنّ، يا ${randomOther} وش تحليلك للوضع؟`,
        `ليه بابلو اختار ${fallen} بالذات؟ تكلم يا ${randomOther}!`,
      ],
      previousBotReplies
    );
  }

  if (lastNightSummary?.doctorSaved) {
    return pickNonRepeating(
      [
        `كفو يا الطبيبة أنقذت الموقف! الحين يا ${randomOther} مين شاك فيه؟`,
        `الطبيبة خربت خطة بابلو الليلة، وش رايك يا ${randomOther}؟`,
      ],
      previousBotReplies
    );
  }

  if (lastNightSummary?.silencedPlayerName) {
    const silenced = lastNightSummary.silencedPlayerName;
    return pickNonRepeating(
      [
        `ليش أسكتوا ${silenced} اليوم؟ يا ${randomOther} تتوقع كان قريب يكشفهم؟`,
        `إسكات ${silenced} يخلي الشك يدور حولك يا ${randomOther}!`,
      ],
      previousBotReplies
    );
  }

  return pickNonRepeating(
    [
      `يا ${randomOther} ساكت من بداية الجولة، وش عندك؟`,
      `خلونا نفتح الموضوع، يا ${randomOther} مين أكثر واحد شاك فيه؟`,
    ],
    previousBotReplies
  );
}

function sanitizeReply(raw: string, botName: string): string {
  let text = raw
    .replace(/\r?\n+/g, " ")
    .replace(/^["'«»“”`]+|["'«»“”`]+$/g, "")
    .trim();

  const escapedName = botName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  text = text
    .replace(new RegExp(`^${escapedName}(?:\\s*\\(بوت\\))?\\s*[:：-]\\s*`, "u"), "")
    .trim();

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 16) {
    text = words.slice(0, 16).join(" ");
  }

  return text.slice(0, 150).trim();
}

function getRoleGuidance(
  botRole: string,
  investigatedResult?: InvestigatedResultInput | string | null
): string {
  if (botRole === "بابلو" || botRole === "الذراع اليمين") {
    return "أنت من العصابة: راوغ بذكاء، دافع عن نفسك بهدوء إن اتُّهمت، ووجّه الشك بلطف نحو لاعب حي آخر بسؤال مقنع.";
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
          ? `نتيجة تحقيقك السري: «${investigatedResult.targetName}» من عصابة بابلو.`
          : `نتيجة تحقيقك السري: «${investigatedResult.targetName}» بريء.`;
    }
    return `أنت المحقق: ${invText} لمّح بثقة أو دافع عن البريء دون التصريح بأنك المحقق.`;
  }
  if (botRole === "المحتال") {
    return "أنت المحتال: شارك بذكاء وغموض واسحب لاعباً معيناً للنقاش دون كشف دورك.";
  }
  return "أنت من أهل المدينة (طبيبة أو مواطن): تفاعل مباشرة مع كلام الآخرين، واسأل من يتكلم كثيراً أو يصمت طويلاً.";
}

function formatNightSummaryText(summary?: NightContextInput | null): string {
  if (!summary) return "لا يوجد ملخص ليل سابق.";
  const parts: string[] = [`الليلة ${summary.round}:`];
  if (summary.eliminatedPlayerName) {
    parts.push(
      `تمت تصفية «${summary.eliminatedPlayerName}»${
        summary.eliminatedRoleAr ? ` (دوره كان: ${summary.eliminatedRoleAr})` : ""
      }.`
    );
  } else if (summary.doctorSaved) {
    parts.push("الطبيبة أنقذت الضحية الليلة ولم يسقط أحد.");
  } else {
    parts.push("مرت الليلة دون تصفية أحد.");
  }
  if (summary.silencedPlayerName) {
    parts.push(`تم إسكات «${summary.silencedPlayerName}» لهذه الجولة.`);
  }
  return parts.join(" ");
}

export async function POST(request: Request) {
  let body: BotChatRequestBody = {};
  try {
    body = (await request.json()) as BotChatRequestBody;
  } catch {
    console.warn("[PABLO][/api/bot-chat] Fallback used: invalid_json");
    return NextResponse.json(
      {
        reply: "يا جماعة ركزوا زين، مين أكثر واحد شاكّين فيه اليوم؟",
        source: "fallback" as const,
        reason: "invalid_json",
      },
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
  const previousBotReplies = Array.isArray(body.previousBotReplies)
    ? body.previousBotReplies
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .slice(-8)
    : [];

  const replyToMessage = body.replyToMessage ?? null;
  const targetBotName =
    typeof body.targetBotName === "string" && body.targetBotName.trim()
      ? body.targetBotName.trim()
      : null;

  const fallback = buildContextAwareFallback({
    botName,
    botRole,
    alivePlayers,
    lastNightSummary: body.lastNightSummary,
    replyToMessage,
    targetBotName,
    previousBotReplies,
    investigatedResult: body.investigatedResult,
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.warn("[PABLO][/api/bot-chat] Fallback used: missing_api_key");
    return NextResponse.json(
      {
        reply: fallback,
        source: "fallback" as const,
        reason: "missing_api_key",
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
              `- ${cleanDisplaySender(m.senderName)} (${senderTypeLabel(m.senderType)}): ${m.text.slice(0, 150)}`
          )
          .join("\n")
      : "(بداية الحوار — لا توجد رسائل لاعبين بعد)";

  const nightSummaryText = formatNightSummaryText(body.lastNightSummary);
  const roleGuidance = getRoleGuidance(botRole, body.investigatedResult);

  const isDirectlyMentioned = Boolean(
    replyToMessage &&
      (targetBotName === botName || textMentionsName(replyToMessage.text, botName))
  );

  let interactionMandate: string;
  if (isDirectlyMentioned && replyToMessage) {
    const accuser = cleanDisplaySender(replyToMessage.senderName);
    interactionMandate = `مهم جداً: اللاعب «${accuser}» ذكرك بالاسم أو وجّه لك اتهاماً في آخر رسالة («${replyToMessage.text.slice(0, 100)}»). دافع عن نفسك مباشرة مخاطباً «${accuser}» بالاسم ووجّه سؤالاً أو شكاً للاعب آخر.`;
  } else if (replyToMessage) {
    const lastSender = cleanDisplaySender(replyToMessage.senderName);
    interactionMandate = `تفاعل مباشرة مع آخر رسالة من «${lastSender}» («${replyToMessage.text.slice(0, 100)}»)${
      targetBotName ? ` والتي ذكرت «${targetBotName}»` : ""
    }: أيّده أو عارضه بوضوح، أو اسحب لاعباً معيناً من الأحياء للنقاش بسؤال قصير مباشر.`;
  } else {
    interactionMandate =
      "هذه بداية نقاش النهار: علّق على حدث الليلة الأخيرة (من سقط أو نجا أو أُسكت) واسحب لاعباً معيناً من الأحياء للنقاش بسؤال قصير.";
  }

  const avoidRepeatBlock =
    previousBotReplies.length > 0
      ? `تجنب تماماً تكرار نفس الافتتاحيات أو العبارات المستخدمة مسبقاً:\n${previousBotReplies
          .map((r) => `• ${r}`)
          .join("\n")}`
      : "تجنب تماماً العبارات العامة المكررة مثل «والله يا جماعة أحس فيه أحد ساكت» أو الاتهامات العشوائية بدون سياق.";

  const prompt = [
    `أنت اللاعب «${botName}» في لعبة الاستنتاج الاجتماعي العربية «بابلو».`,
    `دورك السري: «${botRole}».`,
    `توجيه الدور: ${roleGuidance}`,
    `ملخص الليلة الأخيرة: ${nightSummaryText}`,
    `الأحياء حالياً: ${alivePlayers.join("، ") || "غير محدد"}.`,
    `آخر رسائل الشات:\n${chatContext}`,
    "",
    `المطلوب الآن: ${interactionMandate}`,
    avoidRepeatBlock,
    "",
    "قواعد صارمة:",
    "1. جملة واحدة فقط طبيعية جداً باللهجة السعودية، أقل من 15 كلمة.",
    "2. لا تكشف دورك السري أبداً بشكل مباشر، ولا تذكر أنك بوت أو ذكاء اصطناعي.",
    "3. اكتب الرد مباشرة بدون اسمك في البداية وبدون علامات تنصيص.",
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
          temperature: 0.88,
          maxOutputTokens: 90,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!res.ok) {
      const reason = `http_${res.status}`;
      console.warn(`[PABLO][/api/bot-chat] Fallback used: ${reason}`);
      return NextResponse.json(
        { reply: fallback, source: "fallback" as const, reason },
        { status: 200 }
      );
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
      console.warn("[PABLO][/api/bot-chat] Fallback used: empty_response");
      return NextResponse.json(
        {
          reply: fallback,
          source: "fallback" as const,
          reason: "empty_response",
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { reply: cleaned, source: "gemini" as const },
      { status: 200 }
    );
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.includes("abort"));
    const reason = isAbort ? "timeout" : "network_error";
    console.warn(`[PABLO][/api/bot-chat] Fallback used: ${reason}`);
    return NextResponse.json(
      { reply: fallback, source: "fallback" as const, reason },
      { status: 200 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
