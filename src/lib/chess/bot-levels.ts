export interface BotDifficultyConfig {
  level: number; // 1..8
  key:
    | "beginner"
    | "easy"
    | "casual"
    | "intermediate"
    | "advanced"
    | "expert"
    | "master"
    | "maximum";
  nameTr: string;
  nameEn: string;
  descTr: string;
  descEn: string;
  approxStrengthLabel: string;
  skillLevel: number; // Stockfish Skill Level 0..20
  limitStrength: boolean;
  uciElo?: number; // Stockfish UCI_Elo (1320..3190 in SF17)
  depth: number;
  movetimeMs: number;
  /** Controlled top-N softmax temperature for levels below UCI_Elo floor (1320) */
  multiPvBlunderChance: number;
}

export const BOT_LEVELS: BotDifficultyConfig[] = [
  {
    level: 1,
    key: "beginner",
    nameTr: "Başlangıç",
    nameEn: "Beginner",
    descTr: "Temel kuralları öğrenenler için rahat ve öğretici tempo.",
    descEn: "Relaxed, forgiving engine play for learning the fundamentals.",
    approxStrengthLabel: "~600–800",
    skillLevel: 0,
    limitStrength: true,
    uciElo: 1320,
    depth: 2,
    movetimeMs: 120,
    multiPvBlunderChance: 0.48,
  },
  {
    level: 2,
    key: "easy",
    nameTr: "Kolay",
    nameEn: "Easy",
    descTr: "Açık taşları görür ama derin kombinezonlar aramaz.",
    descEn: "Spots obvious captures while leaving tactical openings.",
    approxStrengthLabel: "~900–1100",
    skillLevel: 3,
    limitStrength: true,
    uciElo: 1320,
    depth: 4,
    movetimeMs: 180,
    multiPvBlunderChance: 0.30,
  },
  {
    level: 3,
    key: "casual",
    nameTr: "Gündelik",
    nameEn: "Casual",
    descTr: "Keyifli pratik maçları için dengeli kulüp başlangıcı.",
    descEn: "Balanced casual opponent for relaxed practice games.",
    approxStrengthLabel: "~1150–1300",
    skillLevel: 6,
    limitStrength: true,
    uciElo: 1350,
    depth: 6,
    movetimeMs: 250,
    multiPvBlunderChance: 0.14,
  },
  {
    level: 4,
    key: "intermediate",
    nameTr: "Orta",
    nameEn: "Intermediate",
    descTr: "Temel taktikleri değerlendiren disiplinli oyun.",
    descEn: "Disciplined play that punishes straightforward tactical slips.",
    approxStrengthLabel: "~1400–1550",
    skillLevel: 9,
    limitStrength: true,
    uciElo: 1500,
    depth: 8,
    movetimeMs: 350,
    multiPvBlunderChance: 0,
  },
  {
    level: 5,
    key: "advanced",
    nameTr: "İleri",
    nameEn: "Advanced",
    descTr: "Sağlam pozisyonel planlar ve keskin taktik hesaplama.",
    descEn: "Solid positional understanding with sharp tactical calculation.",
    approxStrengthLabel: "~1700–1850",
    skillLevel: 13,
    limitStrength: true,
    uciElo: 1750,
    depth: 11,
    movetimeMs: 500,
    multiPvBlunderChance: 0,
  },
  {
    level: 6,
    key: "expert",
    nameTr: "Uzman",
    nameEn: "Expert",
    descTr: "Turnuva seviyesinde yüksek doğruluk ve oyunsonu tekniği.",
    descEn: "Tournament-caliber accuracy and clinical endgame technique.",
    approxStrengthLabel: "~2000–2150",
    skillLevel: 16,
    limitStrength: true,
    uciElo: 2050,
    depth: 14,
    movetimeMs: 700,
    multiPvBlunderChance: 0,
  },
  {
    level: 7,
    key: "master",
    nameTr: "Usta",
    nameEn: "Master",
    descTr: "Usta düzeyinde derin hesaplama ve agresif savunma.",
    descEn: "Master-strength deep search with relentless defensive precision.",
    approxStrengthLabel: "~2350–2550",
    skillLevel: 19,
    limitStrength: true,
    uciElo: 2450,
    depth: 16,
    movetimeMs: 1000,
    multiPvBlunderChance: 0,
  },
  {
    level: 8,
    key: "maximum",
    nameTr: "Maksimum Güç",
    nameEn: "Maximum Strength",
    descTr: "Sınırlamasız tam güç Stockfish motoru.",
    descEn: "Full-strength unthrottled Stockfish engine.",
    approxStrengthLabel: "3000+ (Stockfish)",
    skillLevel: 20,
    limitStrength: false,
    depth: 18,
    movetimeMs: 1400,
    multiPvBlunderChance: 0,
  },
];

export function getBotLevel(level: number): BotDifficultyConfig {
  return BOT_LEVELS.find((b) => b.level === level) ?? BOT_LEVELS[3];
}
