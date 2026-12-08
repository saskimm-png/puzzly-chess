import { notFound } from "next/navigation";
import { ensureSeeded } from "@/lib/db/seed";
import { gameManager } from "@/lib/services/game-manager";
import { GameArena } from "@/components/chess/GameArena";

export const dynamic = "force-dynamic";

export default async function GamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  ensureSeeded();
  const { id } = await params;
  const game = gameManager.getPublicGameState(id);
  if (!game) {
    notFound();
  }

  return <GameArena initialGame={game} />;
}
