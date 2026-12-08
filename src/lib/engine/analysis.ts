import { Chess } from "chess.js";
import { stockfishWorker } from "./stockfish";

export type MoveClassification =
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "missed_mate";

export interface AnalyzedPly {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  playedUci: string;
  playedSan: string;
  bestUci: string;
  bestSan: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number; // White perspective, mate mapped to +-10000
  evalAfterCp: number;
  evalAfterLabel: string; // e.g. "+1.4", "-0.8", "#3"
  mateAfter: number | null;
  cpLoss: number;
  accuracyScore: number; // 0..100 for this single move
  classification: MoveClassification;
  pvUci: string[];
  pvSan: string[];
  explanationTr: string;
  explanationEn: string;
}

export interface FullGameAnalysis {
  whiteAccuracy: number;
  blackAccuracy: number;
  summaryTr: string;
  summaryEn: string;
  plies: AnalyzedPly[];
  engineVersion: string;
  aiProvider: "stockfish" | "stockfish+gemini";
}

function toWinPercent(cpWhite: number): number {
  const clamped = Math.max(-1500, Math.min(1500, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function normalizeEvalCp(cp: number | null, mate: number | null): number {
  if (mate !== null) {
    return mate > 0 ? 10000 - Math.min(99, mate) : -10000 + Math.min(99, Math.abs(mate));
  }
  return cp ?? 0;
}

function formatEvalLabel(cp: number | null, mate: number | null): string {
  if (mate !== null) {
    return mate > 0 ? `+M${mate}` : `-M${Math.abs(mate)}`;
  }
  const pawns = (cp ?? 0) / 100;
  return pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return uci;
  try {
    const c = new Chess(fen);
    const m = c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return m ? m.san : uci;
  } catch {
    return uci;
  }
}

function pvUciToSan(fen: string, pvUci: string[], limit = 6): string[] {
  const c = new Chess(fen);
  const res: string[] = [];
  for (const uci of pvUci.slice(0, limit)) {
    try {
      const m = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) break;
      res.push(m.san);
    } catch {
      break;
    }
  }
  return res;
}

function buildDeterministicExplanations(params: {
  color: "w" | "b";
  playedSan: string;
  bestSan: string;
  classification: MoveClassification;
  evalBeforeMate: number | null;
  evalAfterMate: number | null;
  cpLoss: number;
  fenBefore: string;
  fenAfter: string;
  bestUci: string;
}): { tr: string; en: string } {
  const {
    color,
    playedSan,
    bestSan,
    classification,
    evalBeforeMate,
    evalAfterMate,
    cpLoss,
    fenBefore,
    fenAfter,
    bestUci,
  } = params;

  const sideMate = evalBeforeMate !== null && ((color === "w" && evalBeforeMate > 0) || (color === "b" && evalBeforeMate < 0));
  const oppMateAfter = evalAfterMate !== null && ((color === "w" && evalAfterMate < 0) || (color === "b" && evalAfterMate > 0));

  if (classification === "best") {
    return {
      tr: `${playedSan}, motorun önerdiği en güçlü hamleydi ve konumdaki dengeyi/üstünlüğü korudu.`,
      en: `${playedSan} matched Stockfish's top choice, maintaining optimal control of the position.`,
    };
  }
  if (classification === "good") {
    return {
      tr: `${playedSan} sağlam bir tercih. Alternatif olarak ${bestSan} biraz daha keskin olabilirdi.`,
      en: `${playedSan} is a solid move. ${bestSan} was slightly more precise according to the engine.`,
    };
  }
  if (classification === "missed_mate" || sideMate) {
    return {
      tr: `Zorunlu bir mat fırsatını kaçırdın! ${bestSan} ile rakip şahı mat ağına alabilirdin.`,
      en: `You missed a forced checkmate! Playing ${bestSan} would have started a winning mating sequence.`,
    };
  }
  if (oppMateAfter) {
    return {
      tr: `${playedSan} şah güvenliğini kritik biçimde zayıflattı ve rakibe zorunlu mat verdi. Daha güçlü savunma ${bestSan} idi.`,
      en: `${playedSan} critically weakened your king safety and allowed a forced mate. A stronger defensive move was ${bestSan}.`,
    };
  }

  // Check if best move captures material or gives check
  let bestCaptures = false;
  let bestGivesCheck = false;
  try {
    const probe = new Chess(fenBefore);
    const m = probe.move({
      from: bestUci.slice(0, 2),
      to: bestUci.slice(2, 4),
      promotion: bestUci.length > 4 ? bestUci[4] : undefined,
    });
    if (m) {
      bestCaptures = Boolean(m.captured);
      bestGivesCheck = probe.inCheck();
    }
  } catch {
    // ignore
  }

  const afterChess = new Chess(fenAfter);
  const inCheckNow = afterChess.inCheck();

  if (classification === "blunder") {
    if (bestCaptures) {
      return {
        tr: `Büyük hata (${playedSan}): Burada taş kazanma veya materyal üstünlüğü alma şansın vardı. Daha güçlü hamle ${bestSan} idi.`,
        en: `Blunder (${playedSan}): You missed an opportunity to win material here. A stronger move was ${bestSan}.`,
      };
    }
    return {
      tr: `Ciddi hata (${playedSan}): Konum değeri yaklaşık ${(cpLoss / 100).toFixed(1)} piyon düştü. Motorun önerdiği ${bestSan} hamlesi konumu koruyordu.`,
      en: `Blunder (${playedSan}): Evaluation dropped by about ${(cpLoss / 100).toFixed(1)} pawns. ${bestSan} was necessary to hold the position.`,
    };
  }

  if (classification === "mistake") {
    if (bestGivesCheck) {
      return {
        tr: `Hata (${playedSan}): ${bestSan} ile şah çekerek inisiyatifi ele geçirebilirdin.`,
        en: `Mistake (${playedSan}): You could have seized the initiative with check via ${bestSan}.`,
      };
    }
    if (inCheckNow) {
      return {
        tr: `Hata (${playedSan}): Savunma hamlesi gerekiyordu. ${bestSan} daha güvenli bir seçenekti.`,
        en: `Mistake (${playedSan}): This position required a careful defensive move such as ${bestSan}.`,
      };
    }
    return {
      tr: `Hata (${playedSan}): Daha güçlü hamle ${bestSan} idi; rakibe karşı oyun şansı tanıdın.`,
      en: `Mistake (${playedSan}): A stronger move was ${bestSan}; the played move concedes significant edge.`,
    };
  }

  return {
    tr: `Küçük hata (${playedSan}): ${bestSan} hamlesi daha aktif taş yerleşimi ve daha iyi bir konum sağlıyordu.`,
    en: `Inaccuracy (${playedSan}): ${bestSan} offered cleaner piece coordination and a slightly better position.`,
  };
}

async function enrichCriticalCommentsWithGemini(
  plies: AnalyzedPly[],
  whiteAccuracy: number,
  blackAccuracy: number
): Promise<{
  enriched: boolean;
  summaryTr?: string;
  summaryEn?: string;
  updates: Map<number, { tr: string; en: string }>;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const updates = new Map<number, { tr: string; en: string }>();
  if (!apiKey) return { enriched: false, updates };

  const critical = plies
    .filter((p) => p.classification === "blunder" || p.classification === "mistake" || p.classification === "missed_mate")
    .slice(0, 8);

  if (critical.length === 0) return { enriched: false, updates };

  const factsPayload = critical.map((p) => ({
    ply: p.ply,
    moveNumber: p.moveNumber,
    side: p.color === "w" ? "White" : "Black",
    played: p.playedSan,
    engineBest: p.bestSan,
    enginePV: p.pvSan.join(" "),
    classification: p.classification,
    evalBefore: (p.evalBeforeCp / 100).toFixed(2),
    evalAfter: p.evalAfterLabel,
  }));

  const prompt = `You are a FIDE chess coach explaining Stockfish 17 engine findings.
STRICT RULES:
- Use ONLY the moves and evaluations in the JSON facts below.
- NEVER invent alternative moves, variations, or evaluations not listed in facts.
- Produce JSON ONLY with keys: summaryTr, summaryEn, comments (array of {ply, tr, en}).
- Keep each explanation 1-2 clear, educational sentences.

White accuracy: ${whiteAccuracy.toFixed(1)}%, Black accuracy: ${blackAccuracy.toFixed(1)}%.
Facts: ${JSON.stringify(factsPayload)}`;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );
    if (!res.ok) return { enriched: false, updates };
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { enriched: false, updates };
    const parsed = JSON.parse(text) as {
      summaryTr?: string;
      summaryEn?: string;
      comments?: Array<{ ply: number; tr: string; en: string }>;
    };
    for (const c of parsed.comments ?? []) {
      if (typeof c.ply === "number" && typeof c.tr === "string" && typeof c.en === "string") {
        updates.set(c.ply, { tr: c.tr, en: c.en });
      }
    }
    return {
      enriched: true,
      summaryTr: parsed.summaryTr,
      summaryEn: parsed.summaryEn,
      updates,
    };
  } catch {
    return { enriched: false, updates };
  }
}

export async function analyzeGameWithStockfish(
  movesUci: string[],
  options: { depth?: number; movetimeMs?: number } = {}
): Promise<FullGameAnalysis> {
  const depth = options.depth ?? 10;
  const movetimeMs = options.movetimeMs ?? 120;

  const chess = new Chess();
  const positions: Array<{
    ply: number;
    color: "w" | "b";
    fenBefore: string;
    fenAfter: string;
    playedUci: string;
    playedSan: string;
  }> = [];

  for (let i = 0; i < movesUci.length; i++) {
    const uci = movesUci[i];
    const fenBefore = chess.fen();
    const color = chess.turn();
    const m = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    if (!m) break;
    positions.push({
      ply: i + 1,
      color,
      fenBefore,
      fenAfter: chess.fen(),
      playedUci: uci,
      playedSan: m.san,
    });
  }

  const evals: Array<{
    bestMoveUci: string;
    cpWhite: number | null;
    mateWhite: number | null;
    pvUci: string[];
  }> = [];

  // Evaluate initial position + every resulting position
  const startEval = await stockfishWorker.evaluatePosition(new Chess().fen(), {
    depth,
    movetimeMs,
  });
  evals.push(startEval);

  for (const pos of positions) {
    const cAfter = new Chess(pos.fenAfter);
    if (cAfter.isCheckmate()) {
      const winner = pos.color;
      evals.push({
        bestMoveUci: "",
        cpWhite: null,
        mateWhite: winner === "w" ? 0 : -0.1, // terminal mate marker
        pvUci: [],
      });
    } else if (cAfter.isDraw()) {
      evals.push({
        bestMoveUci: "",
        cpWhite: 0,
        mateWhite: null,
        pvUci: [],
      });
    } else {
      const e = await stockfishWorker.evaluatePosition(pos.fenAfter, {
        depth,
        movetimeMs,
      });
      evals.push(e);
    }
  }

  const plies: AnalyzedPly[] = [];
  const whiteAccs: number[] = [];
  const blackAccs: number[] = [];

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    const before = evals[i];
    const after = evals[i + 1];

    const evalBeforeCp = normalizeEvalCp(before.cpWhite, before.mateWhite);
    const evalAfterCp = normalizeEvalCp(after.cpWhite, after.mateWhite);

    const wpBefore = toWinPercent(evalBeforeCp);
    const wpAfter = toWinPercent(evalAfterCp);

    // Win% loss from moving player's perspective
    const wpLoss =
      pos.color === "w" ? Math.max(0, wpBefore - wpAfter) : Math.max(0, wpAfter - wpBefore);

    const rawCpLoss =
      pos.color === "w"
        ? Math.max(0, evalBeforeCp - evalAfterCp)
        : Math.max(0, evalAfterCp - evalBeforeCp);

    const accuracyScore = Math.max(
      0,
      Math.min(100, 103.1668 * Math.exp(-0.04354 * wpLoss) - 3.1669)
    );

    if (pos.color === "w") whiteAccs.push(accuracyScore);
    else blackAccs.push(accuracyScore);

    const bestUci = before.bestMoveUci || pos.playedUci;
    const bestSan = uciToSan(pos.fenBefore, bestUci);

    const sideHadMate =
      before.mateWhite !== null &&
      ((pos.color === "w" && before.mateWhite > 0) ||
        (pos.color === "b" && before.mateWhite < 0));
    const stillHasMate =
      after.mateWhite !== null &&
      ((pos.color === "w" && after.mateWhite >= 0) ||
        (pos.color === "b" && after.mateWhite <= 0));

    let classification: MoveClassification = "good";
    if (pos.playedUci === bestUci || wpLoss <= 1.2) {
      classification = "best";
    } else if (sideHadMate && !stillHasMate) {
      classification = "missed_mate";
    } else if (wpLoss >= 20 || rawCpLoss >= 300) {
      classification = "blunder";
    } else if (wpLoss >= 10 || rawCpLoss >= 140) {
      classification = "mistake";
    } else if (wpLoss >= 5 || rawCpLoss >= 60) {
      classification = "inaccuracy";
    }

    const expl = buildDeterministicExplanations({
      color: pos.color,
      playedSan: pos.playedSan,
      bestSan,
      classification,
      evalBeforeMate: before.mateWhite,
      evalAfterMate: after.mateWhite,
      cpLoss: rawCpLoss,
      fenBefore: pos.fenBefore,
      fenAfter: pos.fenAfter,
      bestUci,
    });

    plies.push({
      ply: pos.ply,
      moveNumber: Math.ceil(pos.ply / 2),
      color: pos.color,
      playedUci: pos.playedUci,
      playedSan: pos.playedSan,
      bestUci,
      bestSan,
      fenBefore: pos.fenBefore,
      fenAfter: pos.fenAfter,
      evalBeforeCp,
      evalAfterCp,
      evalAfterLabel:
        after.mateWhite === 0 || after.mateWhite === -0.1
          ? "#"
          : formatEvalLabel(after.cpWhite, after.mateWhite),
      mateAfter:
        after.mateWhite !== null && Math.abs(after.mateWhite) >= 1
          ? Math.round(after.mateWhite)
          : null,
      cpLoss: Math.round(rawCpLoss),
      accuracyScore: Number(accuracyScore.toFixed(1)),
      classification,
      pvUci: before.pvUci,
      pvSan: pvUciToSan(pos.fenBefore, before.pvUci),
      explanationTr: expl.tr,
      explanationEn: expl.en,
    });
  }

  const avg = (arr: number[]) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 100;

  const whiteAccuracy = avg(whiteAccs);
  const blackAccuracy = avg(blackAccs);

  const wMistakes = plies.filter(
    (p) => p.color === "w" && (p.classification === "mistake" || p.classification === "blunder" || p.classification === "missed_mate")
  ).length;
  const bMistakes = plies.filter(
    (p) => p.color === "b" && (p.classification === "mistake" || p.classification === "blunder" || p.classification === "missed_mate")
  ).length;

  let summaryTr = `Stockfish 17 analizi tamamlandı. Beyaz %${whiteAccuracy} doğruluk (${wMistakes} kritik hata), Siyah %${blackAccuracy} doğruluk (${bMistakes} kritik hata) ile oynadı.`;
  let summaryEn = `Stockfish 17 review complete. White played at ${whiteAccuracy}% accuracy (${wMistakes} critical errors) and Black at ${blackAccuracy}% accuracy (${bMistakes} critical errors).`;
  let aiProvider: "stockfish" | "stockfish+gemini" = "stockfish";

  const geminiResult = await enrichCriticalCommentsWithGemini(plies, whiteAccuracy, blackAccuracy);
  if (geminiResult.enriched) {
    aiProvider = "stockfish+gemini";
    if (geminiResult.summaryTr) summaryTr = geminiResult.summaryTr;
    if (geminiResult.summaryEn) summaryEn = geminiResult.summaryEn;
    for (const p of plies) {
      const upd = geminiResult.updates.get(p.ply);
      if (upd) {
        p.explanationTr = upd.tr;
        p.explanationEn = upd.en;
      }
    }
  }

  const info = await stockfishWorker.getInfo();

  return {
    whiteAccuracy,
    blackAccuracy,
    summaryTr,
    summaryEn,
    plies,
    engineVersion: info.engineName,
    aiProvider,
  };
}
