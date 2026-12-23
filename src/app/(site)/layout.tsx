import Link from "next/link";
import type { ReactNode } from "react";
import { BellRing, ShieldCheck } from "lucide-react";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="group flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-ink text-paper shadow-[0_10px_20px_-12px_rgba(20,35,31,0.9)] transition-transform group-hover:-rotate-3">
              <BellRing className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-lg text-ink">
                Muayene Hatırlatıcı
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
                KKTC · Özel araçlar
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 text-sm font-semibold text-ink-soft sm:gap-2">
            <Link
              href="/#nasil-calisir"
              className="hidden rounded-lg px-3 py-2 transition-colors hover:bg-paper-deep hover:text-ink sm:inline-flex"
            >
              Nasıl çalışır?
            </Link>
            <Link
              href="/#takvim"
              className="hidden rounded-lg px-3 py-2 transition-colors hover:bg-paper-deep hover:text-ink sm:inline-flex"
            >
              Güncel takvim
            </Link>
            <Link
              href="/gizlilik"
              className="rounded-lg px-3 py-2 transition-colors hover:bg-paper-deep hover:text-ink"
            >
              Gizlilik
            </Link>
            <span className="ml-1 hidden items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal md:inline-flex">
              <ShieldCheck className="size-3.5" aria-hidden />
              Ücretsiz
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-20 border-t border-line bg-cream/60">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-ink text-paper">
                <BellRing className="size-4" aria-hidden />
              </span>
              <span className="font-display text-lg text-ink">
                Muayene Hatırlatıcı
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              KKTC&apos;deki özel araç sahipleri için resmî muayene duyurularına
              dayanan ücretsiz bir hatırlatma aracıdır. Resmî kurum değildir;
              bağlayıcı olan Bayındırlık ve Ulaştırma Bakanlığı&apos;nın
              yayımladığı duyurudur.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
              Sayfalar
            </p>
            <ul className="mt-3 space-y-2 text-sm font-medium text-ink-soft">
              <li>
                <Link href="/" className="hover:text-accent">
                  Plaka sorgulama
                </Link>
              </li>
              <li>
                <Link href="/#takvim" className="hover:text-accent">
                  Güncel muayene takvimi
                </Link>
              </li>
              <li>
                <Link href="/gizlilik" className="hover:text-accent">
                  Gizlilik ve veri kullanımı
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
              Kapsam
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
              <li>Yalnızca D bölümü: özel araçlar, motosiklet, hibrit, elektrikli</li>
              <li>Ticari, kiralık, taksi ve minibüsler kapsam dışı</li>
              <li>E-posta ve Telegram · ücretsiz</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line/70">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} Muayene Hatırlatıcı</p>
            <p>
              Tarihler bilgilendirme amaçlıdır; muayene öncesi resmî duyuruyu
              doğrulayın.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
