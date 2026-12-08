import Link from "next/link";
import { getCurrentUser } from "@/lib/services/auth-service";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="panel-surface rounded-3xl p-8">
          <h1 className="font-display text-2xl font-bold text-rose-300">403 — Forbidden</h1>
          <p className="mt-2 text-xs text-slate-400">
            Administrator privileges are required to access this area.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return <AdminClient />;
}
