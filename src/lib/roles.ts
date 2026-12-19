import { GamePhase, RoleId, TeamId } from "@/types/game";
import type { ThemeId } from "@/components/ThemeProvider";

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

/**
 * Display-only role dictionary for the `girls-pink-light` theme.
 * Database keys (`pablo`, `right_hand`, `doctor`, `detective`, `con_artist`, `citizen`)
 * and game logic remain 100% unchanged in Firestore.
 */
const GIRLS_PINK_ROLE_OVERRIDES: Record<RoleId, Partial<RoleDefinition>> = {
  pablo: {
    nameAr: "إيفل كوين",
    subtitleAr: "ملكة الشر",
    teamLabelAr: "عصابة إيفل كوين",
    shortAbilityAr:
      "تستيقظين في الليل لاختيار لاعبة واحدة لتصفيتها وإخراجها من اللعبة.",
    fullDescriptionAr:
      "العقل المدبر وملكة الشر. تستيقظ كل ليلة لتختار ضحية واحدة لتصفيتها. في وضع (اثنتين إيفل كوين) تتشارك الملكتان الرؤية والتنسيق الليلي، وإذا أُقصيت إحداهما تواصل الأخرى المهمة.",
    nightActionHintAr: "اختاري الضحية التي تريدين تصفيتها الليلة.",
  },
  right_hand: {
    nameAr: "الوصيفة",
    subtitleAr: "حارسة الصمت",
    teamLabelAr: "عصابة إيفل كوين",
    shortAbilityAr:
      "تُسكِتين لاعبة واحدة في النقاش القادم، وتترقّين لتصبحي إيفل كوين إذا أُقصيت جميع الملكات.",
    fullDescriptionAr:
      "يد إيفل كوين اليمنى ومنفّذة التكميم. تختار في الليل لاعبة لمنعها من الكلام والكتابة طوال جولة الحوار القادمة (لا يمكن إسكات نفس اللاعبة ليلتين متتاليتين). إذا تم إقصاء جميع لاعبات إيفل كوين تترقى تلقائياً لتصبح إيفل كوين وترث قدرة التصفية.",
    nightActionHintAr:
      "اختاري لاعبة لإسكات صوتها ومنعها من الشات في الحوار القادم.",
  },
  doctor: {
    nameAr: "رابونزل",
    subtitleAr: "حامية الأميرات",
    teamLabelAr: "الأميرات",
    shortAbilityAr:
      "تحمين لاعبة واحدة كل ليلة من التصفية (يمكنك حماية نفسك مرة واحدة فقط في اللعبة).",
    fullDescriptionAr:
      "الخط الدفاعي الأول لفريق الأميرات. تستيقظ في الليل لاختيار لاعبة واحدة لحمايتها من هجوم إيفل كوين. إذا وافق اختيارها هدف إيفل كوين تنجو اللاعبة ويُعلن إنقاذها. يُسمح لها بحماية نفسها مرة واحدة فقط طوال المباراة.",
    nightActionHintAr: "اختاري لاعبة لحمايتها من التصفية هذه الليلة.",
  },
  detective: {
    nameAr: "سندريلا",
    subtitleAr: "كاشفة الأسرار",
    teamLabelAr: "الأميرات",
    shortAbilityAr:
      "تفحصين لاعبة واحدة كل ليلة لتعرفي فوراً إن كانت من «عصابة إيفل كوين» أم «بريئة».",
    fullDescriptionAr:
      "عين العدالة بين الأميرات. تستيقظ كل ليلة للتحقيق في هوية لاعبة واحدة وتحصل فوراً على النتيجة: «عصابة إيفل كوين» (إيفل كوين أو الوصيفة) أو «بريئة». يُحسم التحقيق على الدور الحقيقي قبل أي تبديل يجريه المحتال نهاية الليل.",
    nightActionHintAr: "اختاري لاعبة للتحقيق في هويتها وكشف انتمائها فوراً.",
  },
  con_artist: {
    fullDescriptionAr:
      "ورقة الفوضى الغامضة (دور اختياري). يستيقظ ليلاً ليختار أحد خيارين: (1) تبديل دوره مع لاعب آخر فيأخذ دوره ويصبح الآخر محتالاً سراً، أو (2) تبديل الأدوار بين لاعبين آخرين دون إخطارهما. تُطبق التبديلات بصمت تام عند نهاية الليل بعد التحقيق، ويظهر المحتال «بريئاً» عند سندريلا ويتبع مصير فريقه الجديد إذا بدّل دوره.",
  },
  citizen: {
    nameAr: "الأميرة",
    subtitleAr: "صوت الأميرات",
    teamLabelAr: "الأميرات",
    shortAbilityAr:
      "لا تملكين قدرة ليلية؛ قوتك في الحوار وكشف التناقضات والتصويت لإقصاء العصابة.",
    fullDescriptionAr:
      "العمود الفقري لفريق الأميرات. تنام طوال الليل بلا قدرة خاصة، وتعتمد على قوة الملاحظة والتحليل خلال الحوار النهاري واستخدام صوتها بذكاء في التصويت لكشف عصابة إيفل كوين.",
    nightActionHintAr: "المملكة نائمة... انتظري حتى يشرق الصباح.",
  },
};

const VILLAGE_ROLE_OVERRIDES: Record<RoleId, Partial<RoleDefinition>> = {
  pablo: {
    nameAr: "الذئب",
    subtitleAr: "صيّاد الليل",
    teamLabelAr: "عصابة الذئب",
    shortAbilityAr:
      "تستيقظ في الليل لاختيار لاعب واحد لافتراسه وإخراجه من القرية.",
    fullDescriptionAr:
      "ذئب الصحراء المفترس. يستيقظ كل ليلة ليختار ضحية واحدة لإخراجها من القرية. في وضع (ذئبان) يتشارك الذئبان الرؤية والتنسيق الليلي، وإذا أُقصي أحدهما يواصل الآخر الصيد.",
    nightActionHintAr: "اختر الضحية التي تريد استهدافها الليلة.",
  },
  right_hand: {
    nameAr: "المحرض",
    subtitleAr: "مُثير الفتنة",
    teamLabelAr: "عصابة الذئب",
    shortAbilityAr:
      "تُسكِت لاعباً واحداً في النقاش القادم، وتترقى لتصبح الذئب إذا أُقصيت جميع الذئاب.",
    fullDescriptionAr:
      "حليف الذئب ومثير البلبلة في القرية. يختار في الليل لاعباً لمنعه من الكلام والكتابة طوال جولة الحوار القادمة (لا يمكن إسكات نفس اللاعب ليلتين متتاليتين). إذا تم إقصاء جميع الذئاب يترقى تلقائياً ليصبح الذئب ويرث قدرة التصفية.",
    nightActionHintAr:
      "اختر لاعباً لإسكات صوته ومنعه من الشات في الحوار القادم.",
  },
  doctor: {
    nameAr: "العشاب",
    subtitleAr: "مداوي القرية",
    teamLabelAr: "أهل القرية",
    shortAbilityAr:
      "تحمي لاعباً واحداً كل ليلة من الافتراس (يمكنك حماية نفسك مرة واحدة فقط في اللعبة).",
    fullDescriptionAr:
      "طبيب الأعشاب وحامي أهل القرية. يستيقظ في الليل لاختيار لاعب واحد لحمايته من هجوم الذئب. إذا وافق اختياره هدف الذئب ينجو اللاعب ويُعلن إنقاذه. يُسمح له بحماية نفسه مرة واحدة فقط طوال المباراة.",
    nightActionHintAr: "اختر لاعباً لحمايته بعلاجك الليلة.",
  },
  detective: {
    nameAr: "العمدة",
    subtitleAr: "حامي الحقيقة",
    teamLabelAr: "أهل القرية",
    shortAbilityAr:
      "تفحص لاعباً واحداً كل ليلة لتعرف فوراً إن كان من «عصابة الذئب» أم «بريئاً».",
    fullDescriptionAr:
      "عين الحق في القرية. يستيقظ كل ليلة للتحقيق في هوية لاعب واحد ويحصل فوراً على النتيجة: «عصابة الذئب» (الذئب أو المحرض) أو «بريء». يُحسم التحقيق على الدور الحقيقي قبل أي تبديل يجريه المحتال نهاية الليل.",
    nightActionHintAr: "اختر لاعباً للتحقيق في هويته وكشف انتمائه فوراً.",
  },
  con_artist: {
    fullDescriptionAr:
      "ورقة الفوضى الغامضة (دور اختياري). يستيقظ ليلاً ليختار أحد خيارين: (1) تبديل دوره مع لاعب آخر فيأخذ دوره ويصبح الآخر محتالاً سراً، أو (2) تبديل الأدوار بين لاعبين آخرين دون إخطارهما. تُطبق التبديلات بصمت تام عند نهاية الليل بعد التحقيق، ويظهر المحتال «بريئاً» عند العمدة ويتبع مصير فريقه الجديد إذا بدّل دوره.",
  },
  citizen: {
    nameAr: "قروي",
    subtitleAr: "صوت القرية",
    teamLabelAr: "أهل القرية",
    shortAbilityAr:
      "لا تملك قدرة ليلية؛ قوتك في الحوار وكشف التناقضات والتصويت لإقصاء الذئب وحليفه.",
    fullDescriptionAr:
      "العمود الفقري لأهل القرية. ينام طوال الليل بلا قدرة خاصة، ويعتمد على قوة الملاحظة والتحليل خلال الحوار النهاري واستخدام صوته بذكاء في التصويت لكشف عصابة الذئب.",
    nightActionHintAr: "القرية نائمة... انتظر حتى يشرق الصباح.",
  },
};

export function isGirlsPinkTheme(theme?: ThemeId | string | null): boolean {
  return theme === "girls-pink-light" || theme === "girls-pink";
}

export function isVillageTheme(theme?: ThemeId | string | null): boolean {
  return theme === "village";
}

export function getRoleDefinition(
  role: RoleId,
  theme?: ThemeId | string | null
): RoleDefinition {
  const base = ROLE_DEFINITIONS[role];
  if (isGirlsPinkTheme(theme)) {
    return {
      ...base,
      ...GIRLS_PINK_ROLE_OVERRIDES[role],
    };
  }
  if (isVillageTheme(theme)) {
    return {
      ...base,
      ...VILLAGE_ROLE_OVERRIDES[role],
    };
  }
  return base;
}

export function getThemeDisplayCopy(theme?: ThemeId | string | null) {
  const girls = isGirlsPinkTheme(theme);
  const village = isVillageTheme(theme);

  if (village) {
    return {
      isGirls: false,
      gangTeamAr: "عصابة الذئب",
      townTeamAr: "أهل القرية",
      innocentVerdictAr: "بريء",
      gangWinTitleAr: "انتصرت عصابة الذئب!",
      townWinTitleAr: "انتصر أهل القرية!",
      gangWinReasonAr:
        "تساوى أو تفوّق عدد أفراد عصابة الذئب على بقية الأحياء! الذئاب تسيطر على القرية.",
      townWinReasonAr:
        "تم إقصاء جميع أفراد عصابة الذئب (الذئب والمحرض)! أهل القرية ينتصرون.",
      doctorSavedHeadlineAr: "العشاب أنقذ الضحية الليلة!",
      doctorSavedSubAr: "لم يفقد أهل القرية أي قروي هذا الصباح.",
      silencedLockReasonAr:
        "تم إسكاتك من المحرض لهذه الجولة! ممنوع الكلام أو الكتابة",
      promotedBannerAr:
        "تمت ترقيتك من المحرض إلى «الذئب» بعد إقصاء الذئاب وورثت قدرة التصفية!",
      doublePabloTitleAr: "ذئبان (Double Pablo)",
      doublePabloDescAr:
        "ذئبان في العصابة يتشاركان الرؤية والتنسيق الليلي (مُوصى به لـ 7+ لاعبين).",
      doublePabloPartnerLabelAr: "الذئب الشريك",
      doublePabloBannerTitleAr: "تنسيق وضع «ذئبان»",
      doublePabloWaitingAr:
        "شريكك «الذئب» لم يختر هدفاً بعد. اختيارك يظهر له فوراً للتنسيق على ضحية واحدة.",
      doctorToggleTitleAr: "العشاب (حماية ليلية)",
      detectiveToggleTitleAr: "العمدة (فحص الانتماء)",
      detectiveToggleDescAr:
        "يكشف فوراً إن كان المشتبه به من عصابة الذئب أم بريئاً.",
      detectiveSelfNoteAr: "أنت العمدة",
      nightOrderHintAr:
        "ينفّذ أصحاب القدرات أوامرهم سراً بترتيب حاسم (العمدة ثم العشاب ثم الذئب ثم المحرض ثم تبديل المحتال في نهاية الليل).",
      townWinRuleAr:
        "عند إقصاء جميع أفراد عصابة الذئب (كل الذئاب + المحرض).",
      gangWinRuleAr:
        "عندما يصبح عدد أفراد عصابة الذئب الأحياء مساوياً أو أكبر من بقية أهل القرية.",
      rosterHeadingAr: "حالة أهل القرية",
    };
  }

  return {
    isGirls: girls,
    gangTeamAr: girls ? "عصابة إيفل كوين" : "عصابة بابلو",
    townTeamAr: girls ? "الأميرات" : "أهل المدينة",
    innocentVerdictAr: girls ? "بريئة" : "بريء",
    gangWinTitleAr: girls ? "انتصرت عصابة إيفل كوين!" : "انتصرت عصابة بابلو!",
    townWinTitleAr: girls ? "انتصرت الأميرات!" : "انتصر أهل المدينة!",
    gangWinReasonAr: girls
      ? "تساوى أو تفوّق عدد أفراد عصابة إيفل كوين على بقية الأحياء! العصابة تسيطر على المملكة."
      : "تساوى أو تفوّق عدد أفراد عصابة بابلو على بقية الأحياء! العصابة تسيطر على المدينة.",
    townWinReasonAr: girls
      ? "تم إقصاء جميع أفراد عصابة إيفل كوين (إيفل كوين والوصيفة)! الأميرات ينتصرن."
      : "تم إقصاء جميع أفراد عصابة بابلو (بابلو والذراع اليمين)! المدينة تنتصر.",
    doctorSavedHeadlineAr: girls
      ? "رابونزل أنقذت الضحية الليلة!"
      : "الطبيبة أنقذت الضحية الليلة!",
    doctorSavedSubAr: girls
      ? "لم تفقد الأميرات أي لاعبة هذا الصباح."
      : "لم يفقد أهل المدينة أي لاعب هذا الصباح.",
    silencedLockReasonAr: girls
      ? "تم إسكاتك من الوصيفة لهذه الجولة! ممنوع الكلام أو الكتابة"
      : "تم إسكاتك من الذراع اليمين لهذه الجولة! ممنوع الكلام أو الكتابة",
    promotedBannerAr: girls
      ? "تمت ترقيتك من الوصيفة إلى «إيفل كوين» بعد إقصاء الملكات وورثتِ قدرة التصفية!"
      : "تمت ترقيتك من الذراع اليمين إلى «بابلو» بعد إقصاء القادة وورثت قدرة التصفية!",
    doublePabloTitleAr: girls
      ? "اثنتين إيفل كوين (Double Pablo)"
      : "اثنين بابلو (Double Pablo)",
    doublePabloDescAr: girls
      ? "ملكتان في العصابة تتشاركان الرؤية والتنسيق الليلي (مُوصى به لـ 7+ لاعبين)."
      : "قائدان في العصابة يتشاركان الرؤية والتنسيق الليلي (مُوصى به لـ 7+ لاعبين).",
    doublePabloPartnerLabelAr: girls ? "إيفل كوين الشريكة" : "بابلو الشريك",
    doublePabloBannerTitleAr: girls
      ? "تنسيق وضع «اثنتين إيفل كوين»"
      : "تنسيق وضع «اثنين بابلو»",
    doublePabloWaitingAr: girls
      ? "شريكتك «إيفل كوين» لم تختر هدفاً بعد. اختيارك يظهر لها فوراً للتنسيق على ضحية واحدة."
      : "شريكك «بابلو» لم يختر هدفاً بعد. اختيارك يظهر له فوراً للتنسيق على ضحية واحدة.",
    doctorToggleTitleAr: girls
      ? "رابونزل (حماية ليلية)"
      : "الطبيبة (حماية ليلية)",
    detectiveToggleTitleAr: girls
      ? "سندريلا (فحص الانتماء)"
      : "المحقق (فحص الانتماء)",
    detectiveToggleDescAr: girls
      ? "تكشف فوراً إن كانت المشتبه بها من عصابة إيفل كوين أم بريئة."
      : "يكشف فوراً إن كان المشتبه به من عصابة بابلو أم بريئاً.",
    detectiveSelfNoteAr: girls ? "أنتِ سندريلا" : "أنت المحقق",
    nightOrderHintAr: girls
      ? "ينفّذ أصحاب القدرات أوامرهم سراً بترتيب حاسم (سندريلا ثم رابونزل ثم إيفل كوين ثم الوصيفة ثم تبديل المحتال في نهاية الليل)."
      : "ينفّذ أصحاب القدرات أوامرهم سراً بترتيب حاسم (المحقق ثم الطبيبة ثم بابلو ثم الذراع اليمين ثم تبديل المحتال في نهاية الليل).",
    townWinRuleAr: girls
      ? "عند إقصاء جميع أفراد عصابة إيفل كوين (كل ملكات إيفل كوين + الوصيفة)."
      : "عند إقصاء جميع أفراد عصابة بابلو (كل قادة بابلو + الذراع اليمين).",
    gangWinRuleAr: girls
      ? "عندما يصبح عدد أفراد عصابة إيفل كوين الأحياء مساوياً أو أكبر من بقية الأميرات."
      : "عندما يصبح عدد أفراد العصابة الأحياء مساوياً أو أكبر من بقية الأحياء.",
    rosterHeadingAr: girls ? "حالة الأميرات واللاعبين" : "حالة لاعبي المدينة",
  };
}

/**
 * Display-only localization for Firestore system announcement strings when viewing in
 * `girls-pink-light` or `village`. Leaves persisted Firestore documents untouched.
 */
export function localizeSystemTextForTheme(
  text: string,
  theme?: ThemeId | string | null
): string {
  if (isGirlsPinkTheme(theme)) {
    return text
      .replaceAll("عصابة بابلو", "عصابة إيفل كوين")
      .replaceAll("أهل المدينة", "الأميرات")
      .replaceAll("المدينة تنتصر", "الأميرات ينتصرن")
      .replaceAll("الذراع اليمين", "الوصيفة")
      .replaceAll("الطبيبة", "رابونزل")
      .replaceAll("المحقق", "سندريلا")
      .replaceAll("المواطن", "الأميرة")
      .replaceAll("دوره كان: بابلو", "دورها كان: إيفل كوين")
      .replaceAll("(بابلو والوصيفة)", "(إيفل كوين والوصيفة)")
      .replaceAll("اثنين بابلو", "اثنتين إيفل كوين");
  }

  if (isVillageTheme(theme)) {
    return text
      .replaceAll("عصابة بابلو", "عصابة الذئب")
      .replaceAll("أهل المدينة", "أهل القرية")
      .replaceAll("المدينة تنتصر", "أهل القرية ينتصرون")
      .replaceAll("الذراع اليمين", "المحرض")
      .replaceAll("الطبيبة", "العشاب")
      .replaceAll("المحقق", "العمدة")
      .replaceAll("المواطن", "قروي")
      .replaceAll("دوره كان: بابلو", "دوره كان: الذئب")
      .replaceAll("(بابلو والمحرض)", "(الذئب والمحرض)")
      .replaceAll("اثنين بابلو", "ذئبان");
  }

  return text;
}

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
  isSilenced: boolean,
  theme?: ThemeId | string | null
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
      reasonAr: getThemeDisplayCopy(theme).silencedLockReasonAr,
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
