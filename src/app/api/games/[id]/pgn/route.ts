import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const db = getDb();
  const g = db
    .prepare(
      "SELECT id, white_name, black_name, result, time_control_label, started_at, pgn FROM games WHERE id = ?"
    )
    .get(id) as
    | {
        id: string;
        white_name: string;
        black_name: string;
        result: string;
        time_control_label: string;
        started_at: string;
        pgn: string;
      }
    | undefined;

  if (!g) {
    return jsonError("Game not found.", 404, "GAME_NOT_FOUND");
  }

  const dateTag = g.started_at.slice(0, 10).replace(/-/g, ".");
  const headers = [
    `[Event "PUZZLY CHESS Match"]`,
    `[Site "PUZZLY CHESS"]`,
    `[Date "${dateTag}"]`,
    `[White "${g.white_name}"]`,
    `[Black "${g.black_name}"]`,
    `[TimeControl "${g.time_control_label}"]`,
    `[Result "${g.result}"]`,
  ].join("\n");

  const body = g.pgn?.trim() ? g.pgn.trim() : "*";
  const fullPgn = `${headers}\n\n${body}${body.endsWith(g.result) ? "" : ` ${g.result}`}\n`;

  return new NextResponse(fullPgn, {
    status: 200,
    headers: {
      "Content-Type": "application/x-chess-pgn; charset=utf-8",
      "Content-Disposition": `attachment; filename="puzzly-chess-${g.id}.pgn"`,
    },
  });
}
