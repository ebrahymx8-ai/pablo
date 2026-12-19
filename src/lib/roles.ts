import { GamePhase, RoleId, TeamId } from "@/types/game";

export interface RoleDefinition {
  id: RoleId;
  nameAr: string;
  subtitleAr: string;
  team: TeamId;
  teamLabelAr: string;
  shortAbilityAr: string;
  fullDescriptionAr: string;
  nightActionHintAr: string;
  badgeColorClass: string;
  borderAccentClass: string;
  glowClass: string;
  hasNightAction: boolean;
}

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  pablo: {
    id: "pablo",
    nameAr: "بابلو",
    subtitleAr: "زعيم العصابة",
    team: "gang",
    teamLabelAr: "عصابة بابلو",
    shortAbilityAr:
      "تستيقظ في الليل لاختيار لاعب واحد لتصفيته وإخراجه من اللعبة.",
    fullDescriptionAr:
      "العقل المدبر وزعيم العصابة. يستيقظ كل ليلة ليختار ضحية واحدة لتصفيتها. في وضع (اثنين بابلو) يتشارك بابلو الثاني الرؤية والتنسيق الليلي، وإذا أُقصي أحدهما يواصل الآخر المهمة.",
    nightActionHintAr: "اختر الضحية التي تريد تصفيتها الليلة.",
    badgeColorClass: "bg-[#8B1E24]/30 text-[#FCA5A5] border-[#B91C1C]/60",
    borderAccentClass: "border-[#B91C1C]/70",
    glowClass: "shadow-[0_0_30px_rgba(185,28,28,0.28)]",
    hasNightAction: true,
  },
  right_hand: {
    id: "right_hand",
    nameAr: "الذراع اليمين",
    subtitleAr: "كابتن الإسكات",
    team: "gang",
    teamLabelAr: "عصابة بابلو",
    shortAbilityAr:
      "تُسكِت لاعباً واحداً في النقاش القادم، وتترقى لتصبح بابلو إذا أُقصي جميع قادة بابلو.",
    fullDescriptionAr:
      "يد بابلو اليمنى ومنفّذ التكميم. يختار في الليل لاعباً لمنعه من الكلام والكتابة طوال جولة الحوار القادمة (لا يمكن إسكات نفس اللاعب ليلتين متتاليتين). إذا تم إقصاء جميع لاعبي بابلو يترقى تلقائياً ليصبح بابلو ويرث قدرة التصفية.",
    nightActionHintAr:
      "اختر لاعباً لإسكات صوته ومنعه من الشات في الحوار القادم.",
    badgeColorClass: "bg-[#7F1D1D]/30 text-[#FDBA74] border-[#C9A24B]/50",
    borderAccentClass: "border-[#C9A24B]/60",
    glowClass: "shadow-[0_0_28px_rgba(201,162,75,0.22)]",
    hasNightAction: true,
  },
  doctor: {
    id: "doctor",
    nameAr: "الطبيبة",
    subtitleAr: "حامية المدينة",
    team: "town",
    teamLabelAr: "أهل المدينة",
    shortAbilityAr:
      "تحمين لاعباً واحداً كل ليلة من التصفية (يمكنك حماية نفسك مرة واحدة فقط في اللعبة).",
    fullDescriptionAr:
      "الخط الدفاعي الأول للمدينة. تستيقظ في الليل لاختيار لاعب واحد لحمايته من رصاصة بابلو. إذا وافق اختيارها هدف بابلو ينجو اللاعب ويُعلن إنقاذه. يُسمح لها بحماية نفسها مرة واحدة فقط طوال المباراة.",
    nightActionHintAr: "اختر لاعباً لحمايته من التصفية هذه الليلة.",
    badgeColorClass: "bg-emerald-950/60 text-emerald-300 border-emerald-500/50",
    borderAccentClass: "border-emerald-500/60",
    glowClass: "shadow-[0_0_28px_rgba(16,185,129,0.22)]",
    hasNightAction: true,
  },
  detective: {
    id: "detective",
    nameAr: "المحقق",
    subtitleAr: "كاشف الحقائق",
    team: "town",
    teamLabelAr: "أهل المدينة",
    shortAbilityAr:
      "تفحص لاعباً واحداً كل ليلة لتعرف فوراً إن كان من «عصابة بابلو» أم «بريئاً».",
    fullDescriptionAr:
      "عين العدالة في المدينة. يستيقظ كل ليلة للتحقيق في هوية لاعب واحد ويحصل فوراً على النتيجة: «عصابة بابلو» (بابلو أو الذراع اليمين) أو «بريء». يُحسم التحقيق على الدور الحقيقي قبل أي تبديل يجريه المحتال نهاية الليل.",
    nightActionHintAr: "اختر لاعباً للتحقيق في هويته وكشف انتمائه فوراً.",
    badgeColorClass: "bg-sky-950/60 text-sky-300 border-sky-500/50",
    borderAccentClass: "border-sky-500/60",
    glowClass: "shadow-[0_0_28px_rgba(14,165,233,0.22)]",
    hasNightAction: true,
  },
  con_artist: {
    id: "con_artist",
    nameAr: "المحتال",
    subtitleAr: "سيد التبديل الصامت",
    team: "neutral",
    teamLabelAr: "مستقل / متقلّب",
    shortAbilityAr:
      "تبدّل دورك مع لاعب آخر، أو تبدّل الأدوار بين لاعبين آخرين بصمت في نهاية الليل.",
    fullDescriptionAr:
      "ورقة الفوضى الغامضة (دور اختياري). يستيقظ ليلاً ليختار أحد خيارين: (1) تبديل دوره مع لاعب آخر فيأخذ دوره ويصبح الآخر محتالاً سراً، أو (2) تبديل الأدوار بين لاعبين آخرين دون إخطارهما. تُطبق التبديلات بصمت تام عند نهاية الليل بعد التحقيق، ويظهر المحتال «بريئاً» عند المحقق ويتبع مصير فريقه الجديد إذا بدّل دوره.",
    nightActionHintAr:
      "اختر تبديل دورك مع لاعب، أو تبديل الأدوار بين لاعبين آخرين بصمت.",
    badgeColorClass: "bg-amber-950/60 text-[#E6C775] border-[#C9A24B]/60",
    borderAccentClass: "border-[#C9A24B]/70",
    glowClass: "shadow-[0_0_28px_rgba(201,162,75,0.25)]",
    hasNightAction: true,
  },
  citizen: {
    id: "citizen",
    nameAr: "المواطن",
    subtitleAr: "صوت المدينة",
    team: "town",
    teamLabelAr: "أهل المدينة",
    shortAbilityAr:
      "لا تملك قدرة ليلية؛ قوتك في الحوار وكشف التناقضات والتصويت لإقصاء العصابة.",
    fullDescriptionAr:
      "العمود الفقري للمدينة. ينام طوال الليل بلا قدرة خاصة، ويعتمد على قوة الملاحظة والتحليل خلال الحوار النهاري واستخدام صوته بذكاء في التصويت لكشف عصابة بابلو.",
    nightActionHintAr: "المدينة نائمة... انتظر حتى يشرق الصباح.",
    badgeColorClass: "bg-slate-800/80 text-[#F4EFE6] border-slate-600/60",
    borderAccentClass: "border-slate-500/50",
    glowClass: "shadow-[0_0_20px_rgba(148,163,184,0.14)]",
    hasNightAction: false,
  },
};

export const ROLE_ORDER: RoleId[] = [
  "pablo",
  "right_hand",
  "doctor",
  "detective",
  "con_artist",
  "citizen",
];

export const PHASE_META: Record<
  GamePhase,
  {
    titleAr: string;
    subtitleAr: string;
    accentClass: string;
    badgeClass: string;
  }
> = {
  lobby: {
    titleAr: "غرفة الانتظار",
    subtitleAr: "المايك والشات مفتوحان للجميع — بانتظار بدء الجولة",
    accentClass: "from-[#C9A24B]/20 to-transparent border-[#C9A24B]/40",
    badgeClass: "bg-[#C9A24B]/20 text-[#E6C775] border-[#C9A24B]/50",
  },
  night: {
    titleAr: "مرحلة الليل",
    subtitleAr: "المدينة نائمة — المايك والشات مغلقان خارج وقت الحوار",
    accentClass: "from-[#8B1E24]/25 to-transparent border-[#8B1E24]/50",
    badgeClass: "bg-[#8B1E24]/30 text-[#FCA5A5] border-[#B91C1C]/60",
  },
  day_discussion: {
    titleAr: "حوار النهار والمناقشة",
    subtitleAr: "المايك والشات مفتوحان للأحياء (عدا المُسكَت)",
    accentClass: "from-teal-500/20 to-transparent border-teal-500/40",
    badgeClass: "bg-teal-950/70 text-teal-200 border-teal-500/50",
  },
  voting: {
    titleAr: "مرحلة التصويت",
    subtitleAr: "اختر المشتبه به أو «تسكيب» — المايك والشات مغلقان",
    accentClass: "from-[#B91C1C]/25 to-transparent border-[#B91C1C]/50",
    badgeClass: "bg-[#B91C1C]/30 text-[#FCA5A5] border-[#B91C1C]/60",
  },
  ended: {
    titleAr: "انتهت المباراة",
    subtitleAr: "تم كشف جميع الأدوار السرية — المايك والشات مفتوحان",
    accentClass: "from-[#C9A24B]/25 to-transparent border-[#C9A24B]/60",
    badgeClass: "bg-[#C9A24B]/25 text-[#F3D993] border-[#C9A24B]/60",
  },
};

export function isGangRole(role: RoleId): boolean {
  return role === "pablo" || role === "right_hand";
}

export function canPlayerSpeakAndChat(
  phase: GamePhase,
  playerIsAlive: boolean,
  isSilenced: boolean
): { allowed: boolean; reasonAr: string | null } {
  if (phase === "lobby" || phase === "ended") {
    return { allowed: true, reasonAr: null };
  }
  if (!playerIsAlive) {
    return {
      allowed: false,
      reasonAr: "أنت في وضع المشاهدة بعد الإقصاء — المايك والشات مغلقان",
    };
  }
  if (phase === "night" || phase === "voting") {
    return {
      allowed: false,
      reasonAr: "المايك والشات مغلقان خارج وقت الحوار",
    };
  }
  // day_discussion
  if (isSilenced) {
    return {
      allowed: false,
      reasonAr: "تم إسكاتك من الذراع اليمين لهذه الجولة! ممنوع الكلام أو الكتابة",
    };
  }
  return { allowed: true, reasonAr: null };
}

export const AVATAR_COLORS = [
  "#8B1E24",
  "#C9A24B",
  "#1E6B7B",
  "#2E7D5B",
  "#6B3FA0",
  "#9E4B2F",
  "#385A7C",
  "#7C4D2B",
  "#4B6B4F",
  "#8C3B5E",
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
