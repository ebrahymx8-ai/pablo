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
    badgeColorClass:
      "bg-[var(--theme-primary-soft)] text-[var(--theme-primary-ink)] border-[var(--theme-primary-border)]",
    borderAccentClass: "border-[var(--theme-primary-border)]",
    glowClass: "shadow-[0_8px_28px_rgba(139,30,36,0.14)]",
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
    badgeColorClass:
      "bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)] border-[var(--theme-accent-border)]",
    borderAccentClass: "border-[var(--theme-accent-border)]",
    glowClass: "shadow-[0_8px_26px_rgba(201,162,75,0.16)]",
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
    badgeColorClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    borderAccentClass: "border-emerald-400/70",
    glowClass: "shadow-[0_8px_26px_rgba(16,185,129,0.14)]",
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
    badgeColorClass: "bg-sky-50 text-sky-800 border-sky-300",
    borderAccentClass: "border-sky-400/70",
    glowClass: "shadow-[0_8px_26px_rgba(14,165,233,0.14)]",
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
    badgeColorClass: "bg-amber-50 text-amber-900 border-amber-300",
    borderAccentClass: "border-amber-400/70",
    glowClass: "shadow-[0_8px_26px_rgba(201,162,75,0.16)]",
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
    badgeColorClass:
      "bg-[var(--theme-bg-subtle)] text-[var(--theme-ink)] border-[var(--theme-border)]",
    borderAccentClass: "border-[var(--theme-border)]",
    glowClass: "shadow-[0_6px_20px_rgba(15,23,42,0.08)]",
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
    accentClass: "border-[var(--theme-accent-border)]",
    badgeClass:
      "bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)] border-[var(--theme-accent-border)]",
  },
  night: {
    titleAr: "مرحلة الليل",
    subtitleAr: "المدينة نائمة — المايك والشات مغلقان خارج وقت الحوار",
    accentClass: "border-[var(--theme-primary-border)]",
    badgeClass:
      "bg-[var(--theme-primary-soft)] text-[var(--theme-primary-ink)] border-[var(--theme-primary-border)]",
  },
  day_discussion: {
    titleAr: "حوار النهار والمناقشة",
    subtitleAr: "المايك والشات مفتوحان للأحياء (عدا المُسكَت)",
    accentClass: "border-[var(--theme-day-border)]",
    badgeClass:
      "bg-[var(--theme-day-soft)] text-[var(--theme-day-ink)] border-[var(--theme-day-border)]",
  },
  voting: {
    titleAr: "مرحلة التصويت",
    subtitleAr: "اختر المشتبه به أو «تسكيب» — المايك والشات مغلقان",
    accentClass: "border-[var(--theme-primary-border)]",
    badgeClass:
      "bg-[var(--theme-primary-soft)] text-[var(--theme-primary-ink)] border-[var(--theme-primary-border)]",
  },
  ended: {
    titleAr: "انتهت المباراة",
    subtitleAr: "تم كشف جميع الأدوار السرية — المايك والشات مفتوحان",
    accentClass: "border-[var(--theme-accent-border)]",
    badgeClass:
      "bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)] border-[var(--theme-accent-border)]",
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
