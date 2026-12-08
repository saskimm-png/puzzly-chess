import { getDb } from "./sqlite";
import { SEED_PUZZLES } from "./seed-puzzles";
import { SEED_LESSONS } from "./seed-lessons";
import { SEED_ARTICLES } from "./seed-articles";
import { hashPassword } from "@/lib/auth/security";
import { getIstanbulDateString } from "@/lib/i18n/types";

export const SEED_ACHIEVEMENTS = [
  {
    id: "ach_first_win",
    code: "first_victory",
    nameTr: "İlk Zafer",
    nameEn: "First Victory",
    descriptionTr: "İlk satranç maçını kazan.",
    descriptionEn: "Win your first chess match.",
    icon: "trophy",
    category: "games",
    threshold: 1,
  },
  {
    id: "ach_ten_wins",
    code: "ten_wins",
    nameTr: "10 Galibiyet",
    nameEn: "10 Wins",
    descriptionTr: "Toplam 10 maç kazan.",
    descriptionEn: "Achieve 10 total victories.",
    icon: "flame",
    category: "games",
    threshold: 10,
  },
  {
    id: "ach_hundred_games",
    code: "hundred_games",
    nameTr: "100 Maç Ustası",
    nameEn: "100 Games Played",
    descriptionTr: "100 resmi veya pratik maç tamamla.",
    descriptionEn: "Complete 100 chess games.",
    icon: "shield",
    category: "games",
    threshold: 100,
  },
  {
    id: "ach_first_mate",
    code: "first_checkmate",
    nameTr: "İlk Şah Mat",
    nameEn: "First Checkmate",
    descriptionTr: "Bir maçı şah mat ile bitir.",
    descriptionEn: "Win a match by checkmate.",
    icon: "crown",
    category: "games",
    threshold: 1,
  },
  {
    id: "ach_puzzle_master",
    code: "puzzle_master",
    nameTr: "Bulmaca Ustası",
    nameEn: "Puzzle Master",
    descriptionTr: "15 taktik bulmaca çöz veya 1500 bulmaca puanına ulaş.",
    descriptionEn: "Solve 15 puzzles or reach 1500 puzzle rating.",
    icon: "puzzle",
    category: "puzzles",
    threshold: 15,
  },
  {
    id: "ach_perfect_tactics",
    code: "perfect_tactics",
    nameTr: "Kusursuz Taktik",
    nameEn: "Perfect Tactics",
    descriptionTr: "Üst üste 5 bulmacayı tek denemede çöz.",
    descriptionEn: "Solve 5 puzzles on the first attempt.",
    icon: "zap",
    category: "puzzles",
    threshold: 5,
  },
  {
    id: "ach_seven_day_streak",
    code: "seven_day_streak",
    nameTr: "7 Günlük Seri",
    nameEn: "Seven-Day Streak",
    descriptionTr: "Arka arkaya 7 gün aktif ol veya günlük bulmaca çöz.",
    descriptionEn: "Maintain a 7-day daily activity streak.",
    icon: "calendar",
    category: "streak",
    threshold: 7,
  },
  {
    id: "ach_opening_explorer",
    code: "opening_explorer",
    nameTr: "Açılış Kaşifi",
    nameEn: "Opening Explorer",
    descriptionTr: "Açılış Akademisi'nden en az 3 dersi tamamla.",
    descriptionEn: "Complete at least 3 lessons in the Opening Academy.",
    icon: "book",
    category: "academy",
    threshold: 3,
  },
  {
    id: "ach_tournament_winner",
    code: "tournament_winner",
    nameTr: "Turnuva Şampiyonu",
    nameEn: "Tournament Winner",
    descriptionTr: "Bir turnuvayı 1. sırada tamamla.",
    descriptionEn: "Finish 1st place in a scheduled tournament.",
    icon: "medal",
    category: "tournaments",
    threshold: 1,
  },
  {
    id: "ach_analyst",
    code: "deep_thinker",
    nameTr: "Derin Analizci",
    nameEn: "Deep Thinker",
    descriptionTr: "Bir maçın yapay zeka analizini incele.",
    descriptionEn: "Run AI post-game analysis on a completed match.",
    icon: "sparkles",
    category: "analysis",
    threshold: 1,
  },
];

let seeded = false;

export function ensureSeeded(): void {
  if (seeded) return;
  const db = getDb();

  // 1. Bootstrap default admin account if no admin exists
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: string } | undefined;

  if (!existingAdmin) {
    const adminId = "usr_admin_root";
    const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@puzzlychess.local";
    const adminPass = process.env.ADMIN_SEED_PASSWORD || "AdminPuzzly2026!";
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, role, email_verified, preferred_language)
       VALUES (?, ?, ?, 'admin', 1, 'tr')`
    ).run(adminId, adminEmail.toLowerCase(), hashPassword(adminPass));

    db.prepare(
      `INSERT OR IGNORE INTO profiles (user_id, username, display_name, avatar_url, bio, country, is_public)
       VALUES (?, 'puzzly_admin', 'Puzzly Moderator', 'crown-purple', 'Platform administrator', 'TR', 1)`
    ).run(adminId);

    for (const cat of ["bullet", "blitz", "rapid", "puzzle"]) {
      db.prepare(
        `INSERT OR IGNORE INTO ratings (user_id, category, rating, rd, volatility, peak_rating)
         VALUES (?, ?, 1500, 150, 0.06, 1500)`
      ).run(adminId, cat);
    }
  }

  // 2. Seed Puzzles (idempotent upsert)
  const insertPuzzle = db.prepare(
    `INSERT OR REPLACE INTO puzzles (id, slug, title_tr, title_en, fen, moves_uci_json, rating, theme, difficulty, explanation_tr, explanation_en, is_daily_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const todayIstanbul = getIstanbulDateString();
  const tomorrowIstanbul = getIstanbulDateString(new Date(Date.now() + 86_400_000));

  for (const p of SEED_PUZZLES) {
    const dailyDate =
      p.isDailyOffsetDays === 0
        ? todayIstanbul
        : p.isDailyOffsetDays === 1
          ? tomorrowIstanbul
          : null;
    insertPuzzle.run(
      p.id,
      p.slug,
      p.titleTr,
      p.titleEn,
      p.fen,
      JSON.stringify(p.movesUci),
      p.rating,
      p.theme,
      p.difficulty,
      p.explanationTr,
      p.explanationEn,
      dailyDate
    );
  }

  // 3. Seed Interactive Academy Lessons
  const insertLesson = db.prepare(
    `INSERT OR REPLACE INTO lessons (id, slug, section, order_index, difficulty, title_tr, title_en, summary_tr, summary_en, steps_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const l of SEED_LESSONS) {
    insertLesson.run(
      l.id,
      l.slug,
      l.section,
      l.orderIndex,
      l.difficulty,
      l.titleTr,
      l.titleEn,
      l.summaryTr,
      l.summaryEn,
      JSON.stringify(l.steps)
    );
  }

  // 4. Seed Achievements
  const insertAch = db.prepare(
    `INSERT OR IGNORE INTO achievements (id, code, name_tr, name_en, description_tr, description_en, icon, category, threshold)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const a of SEED_ACHIEVEMENTS) {
    insertAch.run(
      a.id,
      a.code,
      a.nameTr,
      a.nameEn,
      a.descriptionTr,
      a.descriptionEn,
      a.icon,
      a.category,
      a.threshold
    );
  }

  // 5. Seed Educational SEO Articles
  const insertArt = db.prepare(
    `INSERT OR IGNORE INTO articles (id, slug, category, title_tr, title_en, excerpt_tr, excerpt_en, content_tr, content_en, seo_title_tr, seo_title_en, seo_desc_tr, seo_desc_en, published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  for (const art of SEED_ARTICLES) {
    insertArt.run(
      art.id,
      art.slug,
      art.category,
      art.titleTr,
      art.titleEn,
      art.excerptTr,
      art.excerptEn,
      art.contentTr,
      art.contentEn,
      art.seoTitleTr,
      art.seoTitleEn,
      art.seoDescTr,
      art.seoDescEn
    );
  }

  // 6. Ensure Daily Recurring Tournaments exist for today & tomorrow (Istanbul timezone)
  ensureDailyTournaments();

  seeded = true;
}

export function ensureDailyTournaments(): void {
  const db = getDb();
  const todayStr = getIstanbulDateString();
  const tomorrowStr = getIstanbulDateString(new Date(Date.now() + 86_400_000));

  const dailyTemplates = [
    {
      suffix: "blitz-18",
      hourUtcOffset: 18, // 18:00 Europe/Istanbul -> 15:00 UTC
      format: "arena",
      category: "blitz",
      tc: "3+2",
      initialMs: 180_000,
      incMs: 2_000,
      durationMin: 45,
      rounds: 7,
      titleTr: "Günlük Akşam Blitz Arena",
      titleEn: "Daily Evening Blitz Arena",
      descTr: "Her gün İstanbul saatiyle 18:00'de başlayan 3+2 dereceli Arena turnuvası.",
      descEn: "Daily 3+2 rated Blitz Arena starting at 18:00 Europe/Istanbul.",
    },
    {
      suffix: "rapid-20",
      hourUtcOffset: 20,
      format: "swiss",
      category: "rapid",
      tc: "10+0",
      initialMs: 600_000,
      incMs: 0,
      durationMin: 60,
      rounds: 4,
      titleTr: "Günlük Rapid İsviçre Turnuvası",
      titleEn: "Daily Rapid Swiss Open",
      descTr: "Her gün 20:00 (TSİ) 4 turluk İsviçre sistemi 10+0 Rapid turnuvası.",
      descEn: "Daily 4-round 10+0 Rapid Swiss tournament starting at 20:00 Europe/Istanbul.",
    },
    {
      suffix: "bullet-22",
      hourUtcOffset: 22,
      format: "arena",
      category: "bullet",
      tc: "1+0",
      initialMs: 60_000,
      incMs: 0,
      durationMin: 30,
      rounds: 10,
      titleTr: "Gece Bullet Sprint Arena",
      titleEn: "Night Bullet Sprint Arena",
      descTr: "Her gece 22:00 (TSİ) tempolu 1+0 Bullet Arena turnuvası.",
      descEn: "Fast-paced 1+0 Bullet Arena every night at 22:00 Europe/Istanbul.",
    },
  ];

  const insertT = db.prepare(
    `INSERT OR IGNORE INTO tournaments (id, slug, title_tr, title_en, description_tr, description_en, format, category, time_control_label, initial_ms, increment_ms, rated, max_players, rounds_total, current_round, duration_minutes, status, starts_at, ends_at, is_daily_recurring, schedule_cron, timezone)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 128, ?, 0, ?, ?, ?, ?, 1, ?, 'Europe/Istanbul')`
  );

  for (const dateStr of [todayStr, tomorrowStr]) {
    for (const tpl of dailyTemplates) {
      const slug = `daily-${dateStr}-${tpl.suffix}`;
      const id = `trn_${slug}`;
      // Europe/Istanbul is UTC+3 year-round
      const hh = String(tpl.hourUtcOffset).padStart(2, "0");
      const startIso = new Date(`${dateStr}T${hh}:00:00+03:00`).toISOString();
      const endIso = new Date(
        new Date(startIso).getTime() + tpl.durationMin * 60_000
      ).toISOString();

      const now = Date.now();
      const startMs = new Date(startIso).getTime();
      const endMs = new Date(endIso).getTime();
      const status =
        now >= endMs ? "completed" : now >= startMs ? "live" : "upcoming";

      insertT.run(
        id,
        slug,
        `${tpl.titleTr} (${dateStr})`,
        `${tpl.titleEn} (${dateStr})`,
        tpl.descTr,
        tpl.descEn,
        tpl.format,
        tpl.category,
        tpl.tc,
        tpl.initialMs,
        tpl.incMs,
        tpl.rounds,
        tpl.durationMin,
        status,
        startIso,
        endIso,
        `0 ${tpl.hourUtcOffset} * * *`
      );
    }
  }
}
