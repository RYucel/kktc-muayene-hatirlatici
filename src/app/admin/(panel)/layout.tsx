import Link from "next/link";
import type { ReactNode } from "react";
import { BellRing, ExternalLink, LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Yönetim",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-ink text-paper">
              <BellRing className="size-4" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-base text-ink">
                Muayene Hatırlatıcı
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
                Yönetim
              </span>
            </span>
          </Link>

          <AdminNav />

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
            >
              Siteyi gör
              <ExternalLink className="size-3.5" aria-hidden />
            </Link>
            <form action={logoutAction}>
              <SubmitButton
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-cream px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-danger/30 hover:text-danger disabled:opacity-60"
                pendingText="Çıkılıyor…"
              >
                <LogOut className="size-3.5" aria-hidden />
                Çıkış
              </SubmitButton>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
