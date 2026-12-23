import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BellRing, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import { isAdminAuthenticated } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Yönetici girişi",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) {
    redirect("/admin");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-accent"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Siteye dön
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal">
            <ShieldCheck className="size-3.5" aria-hidden />
            Yalnızca yönetici
          </span>
        </div>

        <div className="paper-card p-7 sm:p-8">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-ink text-paper">
            <BellRing className="size-5" aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-3xl leading-tight text-ink">
            Yönetim paneli
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Resmî duyuruları eklemek, yayımlamak ve hatırlatma mesajlarını
            izlemek için giriş yapın.
          </p>
          <div className="mt-6">
            <LoginForm />
          </div>
        </div>

        <p className="mt-4 text-center text-xs leading-relaxed text-muted">
          Bu alan yalnızca site yöneticisi içindir. Giriş bilgileri sunucu
          ortamındaki <code>ADMIN_EMAIL</code> ve <code>ADMIN_PASSWORD</code>{" "}
          değerlerinden okunur.
        </p>
      </div>
    </div>
  );
}
