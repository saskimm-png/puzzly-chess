import http from "node:http";
import next from "next";
import { WebSocketServer, type WebSocket } from "ws";
import { ensureSeeded } from "./src/lib/db/seed";
import { SESSION_COOKIE_NAME } from "./src/lib/auth/security";
import { getUserFromToken } from "./src/lib/services/auth-core";
import { gameManager } from "./src/lib/services/game-manager";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

async function main() {
  ensureSeeded();
  gameManager.ensureTicker();

  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", async (req, socket, head) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname !== "/ws") {
      // Let Next.js handle HMR /_next/webpack-hmr in dev mode
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    const user = token ? await getUserFromToken(token) : null;

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req, user);
    });
  });

  wss.on(
    "connection",
    (
      ws: WebSocket,
      _req: http.IncomingMessage,
      user: Awaited<ReturnType<typeof getUserFromToken>>
    ) => {
      if (user) {
        gameManager.registerUserSocket(user.id, ws);
      }

      ws.send(
        JSON.stringify({
          type: "connected",
          authenticated: Boolean(user),
          userId: user?.id ?? null,
        })
      );

      ws.on("message", async (raw) => {
        try {
          const msg = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
          const type = String(msg.type || "");

          if (type === "ping") {
            ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
            return;
          }

          if (type === "subscribe_game" && typeof msg.gameId === "string") {
            gameManager.subscribeGame(msg.gameId, ws);
            const state = gameManager.getPublicGameState(msg.gameId);
            if (state) {
              ws.send(JSON.stringify({ type: "game_state", game: state }));
            }
            return;
          }

          if (type === "subscribe_room" && typeof msg.pin === "string") {
            gameManager.subscribeRoom(msg.pin, ws);
            ws.send(JSON.stringify({ type: "room_subscribed", pin: msg.pin.toUpperCase() }));
            return;
          }

          if (type === "make_move" && typeof msg.gameId === "string") {
            const res = await gameManager.makeMove({
              gameId: msg.gameId,
              actorId: user?.id ?? null,
              guestToken: typeof msg.guestToken === "string" ? msg.guestToken : null,
              from: String(msg.from || ""),
              to: String(msg.to || ""),
              promotion: typeof msg.promotion === "string" ? msg.promotion : undefined,
            });
            if (!res.ok) {
              ws.send(JSON.stringify({ type: "action_error", error: res.error }));
            }
            return;
          }

          if (type === "resign" && typeof msg.gameId === "string") {
            const res = await gameManager.resignGame(
              msg.gameId,
              user?.id ?? null,
              typeof msg.guestToken === "string" ? msg.guestToken : null
            );
            if (!res.ok) {
              ws.send(JSON.stringify({ type: "action_error", error: res.error }));
            }
            return;
          }

          if (type === "offer_draw" && typeof msg.gameId === "string") {
            const res = await gameManager.offerDraw(
              msg.gameId,
              user?.id ?? null,
              typeof msg.guestToken === "string" ? msg.guestToken : null
            );
            if (!res.ok) {
              ws.send(JSON.stringify({ type: "action_error", error: res.error }));
            } else if ("declinedByAi" in res && res.declinedByAi) {
              ws.send(JSON.stringify({ type: "draw_declined_ai" }));
            }
            return;
          }

          if (type === "respond_draw" && typeof msg.gameId === "string") {
            const res = await gameManager.respondDraw(
              msg.gameId,
              user?.id ?? null,
              Boolean(msg.accept),
              typeof msg.guestToken === "string" ? msg.guestToken : null
            );
            if (!res.ok) {
              ws.send(JSON.stringify({ type: "action_error", error: res.error }));
            }
          }
        } catch {
          ws.send(JSON.stringify({ type: "action_error", error: "INVALID_MESSAGE" }));
        }
      });

      ws.on("close", () => {
        gameManager.unregisterSocket(ws, user?.id);
      });
    }
  );

  server.listen(port, hostname, () => {
    console.log(`> PUZZLY CHESS ready on http://${hostname}:${port} (WS /ws)`);
  });
}

main().catch((err) => {
  console.error("Failed to start PUZZLY CHESS server:", err);
  process.exit(1);
});
