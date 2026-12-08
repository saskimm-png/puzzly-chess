import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Chess } from "chess.js";
import { getBotLevel } from "@/lib/chess/bot-levels";

export interface EngineEvalResult {
  bestMoveUci: string;
  cpWhite: number | null; // centipawns from White's perspective
  mateWhite: number | null; // mate in N from White's perspective (+ White mates, - Black mates)
  pvUci: string[];
  depth: number;
  multiPv?: Array<{
    multipv: number;
    moveUci: string;
    cpWhite: number | null;
    mateWhite: number | null;
    pvUci: string[];
  }>;
}

function resolveStockfishExecutable(): {
  cmd: string;
  args: string[];
  mode: "native" | "wasm";
} {
  const candidates = [
    process.env.STOCKFISH_PATH,
    "/home/toprak/.local/bin/stockfish",
    "/usr/games/stockfish",
    "/usr/bin/stockfish",
    "/usr/local/bin/stockfish",
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return { cmd: p, args: [], mode: "native" };
    }
  }

  const wasmJs = path.join(
    process.cwd(),
    "node_modules",
    "stockfish",
    "bin",
    "stockfish-19-lite-single.js"
  );
  if (fs.existsSync(wasmJs)) {
    return { cmd: process.execPath, args: [wasmJs], mode: "wasm" };
  }

  throw new Error("Stockfish binary or WASM runner not found.");
}

class UciEngineWorker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private mode: "native" | "wasm" = "native";
  private engineName = "Stockfish 17";
  private queue: Promise<void> = Promise.resolve();

  private async ensureStarted(): Promise<ChildProcessWithoutNullStreams> {
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      return this.proc;
    }

    const exe = resolveStockfishExecutable();
    this.mode = exe.mode;
    const proc = spawn(exe.cmd, exe.args, { stdio: ["pipe", "pipe", "pipe"] });
    this.proc = proc;

    proc.on("exit", () => {
      if (this.proc === proc) this.proc = null;
    });

    await this.sendAndWait(proc, "uci", (line) => line === "uciok", (line) => {
      if (line.startsWith("id name ")) {
        this.engineName = line.slice(8).trim();
      }
    });

    const threads = Math.max(1, Math.min(4, Number(process.env.STOCKFISH_THREADS || "2")));
    const hash = Math.max(16, Math.min(256, Number(process.env.STOCKFISH_HASH_MB || "64")));
    if (this.mode === "native") {
      proc.stdin.write(`setoption name Threads value ${threads}\n`);
    }
    proc.stdin.write(`setoption name Hash value ${hash}\n`);
    await this.sendAndWait(proc, "isready", (line) => line === "readyok");
    return proc;
  }

  private sendAndWait(
    proc: ChildProcessWithoutNullStreams,
    cmd: string,
    donePredicate: (line: string) => boolean,
    onLine?: (line: string) => void,
    timeoutMs = 15_000
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let buffer = "";
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`UCI timeout waiting for command: ${cmd}`));
      }, timeoutMs);

      const onData = (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.trim();
          if (!line) continue;
          onLine?.(line);
          if (donePredicate(line)) {
            cleanup();
            resolve();
            return;
          }
        }
      };

      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };

      const cleanup = () => {
        clearTimeout(timer);
        proc.stdout.off("data", onData);
        proc.off("error", onError);
      };

      proc.stdout.on("data", onData);
      proc.on("error", onError);
      proc.stdin.write(`${cmd}\n`);
    });
  }

  public runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  public shutdown(): void {
    if (this.proc && !this.proc.killed) {
      try {
        this.proc.stdin.write("quit\n");
        this.proc.kill("SIGTERM");
      } catch {
        // ignore
      }
      this.proc = null;
    }
  }

  public async getInfo(): Promise<{ available: boolean; engineName: string; mode: string }> {
    try {
      await this.runExclusive(async () => {
        await this.ensureStarted();
      });
      return { available: true, engineName: this.engineName, mode: this.mode };
    } catch {
      return { available: false, engineName: "Unavailable", mode: "none" };
    }
  }

  public async evaluatePosition(
    fen: string,
    options: {
      depth?: number;
      movetimeMs?: number;
      skillLevel?: number;
      limitStrength?: boolean;
      uciElo?: number;
      multiPv?: number;
    } = {}
  ): Promise<EngineEvalResult> {
    return this.runExclusive(async () => {
      const proc = await this.ensureStarted();
      const chess = new Chess(fen);
      if (chess.isGameOver()) {
        return {
          bestMoveUci: "",
          cpWhite: chess.isCheckmate() ? (chess.turn() === "w" ? -10000 : 10000) : 0,
          mateWhite: chess.isCheckmate() ? (chess.turn() === "w" ? -0.1 : 0.1) : null,
          pvUci: [],
          depth: 0,
          multiPv: [],
        };
      }
      const sideSign = chess.turn() === "w" ? 1 : -1;

      const skill = options.skillLevel ?? 20;
      const limitStrength = options.limitStrength ?? false;
      const multiPv = Math.max(1, Math.min(5, options.multiPv ?? 1));

      proc.stdin.write(`setoption name MultiPV value ${multiPv}\n`);
      proc.stdin.write(`setoption name Skill Level value ${skill}\n`);
      proc.stdin.write(
        `setoption name UCI_LimitStrength value ${limitStrength ? "true" : "false"}\n`
      );
      if (limitStrength && options.uciElo) {
        const clampedElo = Math.max(1320, Math.min(3190, options.uciElo));
        proc.stdin.write(`setoption name UCI_Elo value ${clampedElo}\n`);
      }

      await this.sendAndWait(proc, "isready", (line) => line === "readyok");
      proc.stdin.write(`position fen ${fen}\n`);

      const pvMap = new Map<
        number,
        {
          multipv: number;
          moveUci: string;
          cpWhite: number | null;
          mateWhite: number | null;
          pvUci: string[];
          depth: number;
        }
      >();

      let bestMoveUci = "";
      const goParts = ["go"];
      if (options.movetimeMs) goParts.push(`movetime ${options.movetimeMs}`);
      else if (options.depth) goParts.push(`depth ${options.depth}`);
      else goParts.push("movetime 300");

      await this.sendAndWait(
        proc,
        goParts.join(" "),
        (line) => line.startsWith("bestmove "),
        (line) => {
          if (line.startsWith("info ") && line.includes(" pv ")) {
            const tokens = line.split(/\s+/);
            let depth = 0;
            let multipv = 1;
            let cp: number | null = null;
            let mate: number | null = null;
            let pvIndex = -1;

            for (let i = 1; i < tokens.length; i++) {
              if (tokens[i] === "depth" && tokens[i + 1]) depth = Number(tokens[i + 1]);
              else if (tokens[i] === "multipv" && tokens[i + 1]) multipv = Number(tokens[i + 1]);
              else if (tokens[i] === "cp" && tokens[i + 1]) cp = Number(tokens[i + 1]);
              else if (tokens[i] === "mate" && tokens[i + 1]) mate = Number(tokens[i + 1]);
              else if (tokens[i] === "pv") {
                pvIndex = i + 1;
                break;
              }
            }
            if (pvIndex > 0 && pvIndex < tokens.length) {
              const pvUci = tokens.slice(pvIndex);
              pvMap.set(multipv, {
                multipv,
                moveUci: pvUci[0],
                cpWhite: cp !== null ? cp * sideSign : null,
                mateWhite: mate !== null ? mate * sideSign : null,
                pvUci,
                depth,
              });
            }
          } else if (line.startsWith("bestmove ")) {
            bestMoveUci = line.split(/\s+/)[1] || "";
          }
        },
        20_000
      );

      // Reset MultiPV & LimitStrength to defaults after search
      if (multiPv > 1) proc.stdin.write("setoption name MultiPV value 1\n");
      if (limitStrength) proc.stdin.write("setoption name UCI_LimitStrength value false\n");

      const top = pvMap.get(1);
      const multiPvList = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);

      return {
        bestMoveUci: bestMoveUci || top?.moveUci || "",
        cpWhite: top?.cpWhite ?? null,
        mateWhite: top?.mateWhite ?? null,
        pvUci: top?.pvUci ?? (bestMoveUci ? [bestMoveUci] : []),
        depth: top?.depth ?? options.depth ?? 10,
        multiPv: multiPvList,
      };
    });
  }
}

const globalForEngine = globalThis as unknown as { __puzzlyStockfish?: UciEngineWorker };
export const stockfishWorker =
  globalForEngine.__puzzlyStockfish ?? (globalForEngine.__puzzlyStockfish = new UciEngineWorker());

export async function getStockfishHealth() {
  return stockfishWorker.getInfo();
}

export async function computeBotMove(
  fen: string,
  difficultyLevel: number
): Promise<{ uci: string; san: string; fenAfter: string }> {
  const cfg = getBotLevel(difficultyLevel);
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) {
    throw new Error("No legal moves available in this position.");
  }

  const useMultiPv = cfg.multiPvBlunderChance > 0 && legalMoves.length > 1;
  const evalRes = await stockfishWorker.evaluatePosition(fen, {
    depth: cfg.depth,
    movetimeMs: cfg.movetimeMs,
    skillLevel: cfg.skillLevel,
    limitStrength: cfg.limitStrength,
    uciElo: cfg.uciElo,
    multiPv: useMultiPv ? 4 : 1,
  });

  let chosenUci = evalRes.bestMoveUci;

  if (useMultiPv && evalRes.multiPv && evalRes.multiPv.length > 1) {
    if (Math.random() < cfg.multiPvBlunderChance) {
      const pool = evalRes.multiPv.slice(1);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick?.moveUci) chosenUci = pick.moveUci;
    }
  }

  const from = chosenUci.slice(0, 2);
  const to = chosenUci.slice(2, 4);
  const promotion = chosenUci.length > 4 ? chosenUci[4] : undefined;

  let moveObj = null;
  try {
    moveObj = chess.move({ from, to, promotion });
  } catch {
    moveObj = null;
  }

  if (!moveObj) {
    // Fallback strictly to first legal move if engine returned unexpected format
    const fallback = legalMoves[0];
    moveObj = chess.move(fallback);
    chosenUci = `${moveObj.from}${moveObj.to}${moveObj.promotion || ""}`;
  }

  return {
    uci: chosenUci,
    san: moveObj.san,
    fenAfter: chess.fen(),
  };
}
