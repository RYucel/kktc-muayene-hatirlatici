import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  Info,
  ShieldCheck,
} from "lucide-react";
import { AddToCalendar } from "@/components/AddToCalendar";
import { PhaseBadge } from "@/components/PhaseBadge";
import { SubscribePanel } from "@/components/SubscribePanel";
import { getTelegramBotUsername } from "@/lib/config";
import {
  formatLongDate,
  formatWindow,
  todayNicosia,
} from "@/lib/domain/dates";
import { normalizePrefixParam } from "@/lib/domain/plate";
import { lookupPrefix } from "@/lib/services/schedule-repository";
import { btnPrimary, btnSecondary, eyebrow } from "@/lib/ui";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ prefix: string }>;
}

function daysLabel(days: number): string {
  return days === 1 ? "1 gün" : `${days} gün`;
}

export async function generateMetadata({ params }: PageProps) {
  const { prefix: rawPrefix } = await params;
  const prefix = normalizePrefixParam(rawPrefix);
  return {
    title: prefix
      ? `${prefix} plaka öneki muayene takvimi`
      : "Muayene takvimi",
    description: prefix
      ? `${prefix} harf önekiyle başlayan KKTC özel araçları için resmî muayene penceresi ve ücretsiz hatırlatma aboneliği.`
      : undefined,
  };
}

export default async function PrefixResultPage({ params }: PageProps) {
  const { prefix: rawPrefix } = await params;
  const prefix = normalizePrefixParam(rawPrefix);
  if (!prefix) notFound();

  const today = todayNicosia();
  const lookup = await lookupPrefix(prefix, today);
  const primary = lookup.primary;
  const telegramEnabled = Boolean(getTelegramBotUsername());

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-accent"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Yeni sorgulama
      </Link>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="space-y-5">
          {/* BAŞLIK */}
          <header>
            <p className={eyebrow}>Özel araç · D bölümü</p>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-2">
              <h1 className="font-display text-5xl leading-none text-ink sm:text-6xl">
                {prefix}
              </h1>
              <p className="pb-1 text-lg text-ink-soft">
                harf önekiyle başlayan plakalar
              </p>
            </div>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
              {prefix} 123 gibi bu önekle başlayan <strong className="font-semibold text-ink-soft">özel araçlar</strong>{" "}
              için resmî duyurulardaki muayene penceresi aşağıdadır. Ticari
              araçlar kapsam dışıdır.
            </p>
          </header>

          {/* ANA SONUÇ KARTI */}
          {primary ? (
            <section className="paper-card overflow-hidden" aria-labelledby="window-heading">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper/60 px-6 py-4 sm:px-8">
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                  {primary.periodKey.replace("-", " – ")} dönemi · Sürüm {primary.revision}
                </span>
                <PhaseBadge phase={primary.phase} />
              </div>

              <div className="px-6 py-7 sm:px-8 sm:py-8">
                <div className="flex items-start gap-3">
                  <CalendarDays className="mt-2 size-5 shrink-0 text-accent" aria-hidden />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                      Muayene pencereniz
                    </p>
                    <h2
                      id="window-heading"
                      className="mt-1 font-display text-[2.1rem] leading-[1.12] text-ink sm:text-[2.6rem]"
                    >
                      {formatWindow(primary.startDate, primary.endDate)}
                    </h2>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5 text-sm">
                  {primary.phase === "upcoming" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 font-semibold text-teal">
                        <Clock className="size-3.5" aria-hidden />
                        Pencereye {daysLabel(primary.daysUntilStart)} var
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 font-semibold text-ink-soft">
                        İlk gün: {formatLongDate(primary.startDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 font-semibold text-ink-soft">
                        Son gün: {formatLongDate(primary.endDate)}
                      </span>
                    </>
                  ) : null}

                  {primary.phase === "open" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 font-semibold text-accent-dark">
                        <Clock className="size-3.5" aria-hidden />
                        {primary.daysUntilEnd === 0
                          ? "Bugün son gün"
                          : `Son güne ${daysLabel(primary.daysUntilEnd)} var`}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 font-semibold text-ink-soft">
                        Son gün: {formatLongDate(primary.endDate)}
                      </span>
                    </>
                  ) : null}

                  {primary.phase === "passed" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper-deep px-3 py-1.5 font-semibold text-muted">
                      <Clock className="size-3.5" aria-hidden />
                      {formatLongDate(primary.endDate)} tarihinde sona erdi
                    </span>
                  ) : null}
                </div>

                {primary.phase === "passed" ? (
                  <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-gold/25 bg-gold-soft px-4 py-3 text-sm leading-relaxed text-ink-soft">
                    <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                    <p>
                      Bu önek için yayımlanmış daha yeni bir pencere sistemde
                      bulunmuyor. Yeni bir duyuru eklendiğinde plakanız yeniden
                      kontrol edilir; önekiniz listede çıkarsa tarih açıklandığında
                      haber veririz.
                    </p>
                  </div>
                ) : null}

                {primary.phase === "open" ? (
                  <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-accent/20 bg-accent-soft/60 px-4 py-3 text-sm leading-relaxed text-ink-soft">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    <p>
                      Muayene pencereniz şu anda açık. Yoğunluk yaşanmaması için
                      erkenden randevu almanız önerilir; güncel belge listesi için
                      resmî duyuruyu inceleyin.
                    </p>
                  </div>
                ) : null}

                {primary.phase !== "passed" ? (
                  <AddToCalendar prefix={prefix} window={primary} />
                ) : null}

                <div className="mt-6 rounded-xl border border-line bg-paper/50 px-4 py-3.5">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Kaynak
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {primary.noticeTitle}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{primary.sourceName}</p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <a
                      href={primary.sourcePdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnSecondary}
                    >
                      <FileText className="size-4" aria-hidden />
                      Resmî duyuruyu görüntüle
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                    {primary.sourceUrl !== primary.sourcePdfUrl ? (
                      <a
                        href={primary.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 self-center text-sm font-semibold text-teal hover:text-teal-dark"
                      >
                        Kaynak sayfa
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="paper-card p-6 sm:p-8" aria-labelledby="not-listed-heading">
              <PhaseBadge phase="not_listed" />
              <h2
                id="not-listed-heading"
                className="mt-4 font-display text-[2rem] leading-tight text-ink"
              >
                {prefix} öneki yayımlanmış özel araç listelerinde yok
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
                Bu önek için sistemde kayıtlı yayımlanmış bir muayene penceresi
                bulunmuyor. Tahmini veya henüz açıklanmamış bir tarih
                göstermiyoruz. Yeni bir resmî duyuru eklendiğinde plakanız yeniden
                kontrol edilir; önekiniz listede çıkarsa tarih açıklandığında
                haber veririz.
              </p>
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-line bg-paper/50 px-4 py-3 text-sm leading-relaxed text-ink-soft">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
                <p>
                  Önekinizin yanlış olmadığından emin misiniz? Plakanızda harfler
                  ve rakamlar arasında boşluk olabilir (ör. <strong>KA 123</strong>).
                  Ticari araç plakaları bu sürümde kapsam dışıdır.
                </p>
              </div>
            </section>
          )}

          {/* TÜM PENCERELER */}
          {lookup.windows.length > 1 ? (
            <section className="paper-card p-6 sm:p-8" aria-labelledby="all-windows-heading">
              <h2
                id="all-windows-heading"
                className="font-display text-xl text-ink"
              >
                {prefix} önekinin tüm pencereleri
              </h2>
              <ul className="mt-4 divide-y divide-line">
                {lookup.windows.map((window) => (
                  <li
                    key={window.windowId}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {formatWindow(window.startDate, window.endDate)}
                      </p>
                      <p className="text-xs text-muted">
                        {window.periodKey.replace("-", " – ")} dönemi · Sürüm {window.revision}
                      </p>
                    </div>
                    <PhaseBadge phase={window.phase} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* SAĞ SÜTUN */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <SubscribePanel
            prefix={prefix}
            state={lookup.state}
            telegramEnabled={telegramEnabled}
          />

          <section className="paper-card p-6">
            <h2 className="font-display text-xl text-ink">
              Hatırlatmalar ne zaman gelir?
            </h2>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
              {[
                "Tarihiniz yeni duyuruda ilk kez açıklandığında",
                "Pencereniz başlamadan 14 gün önce",
                "Pencerenizin başladığı gün",
                "Pencereniz bitmeden 3 gün önce",
              ].map((text, index) => (
                <li key={text} className="flex items-start gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-teal-soft text-xs font-bold text-teal">
                    {index + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">
              Abone olduğunuzda pencere zaten açıksa karşılama mesajında güncel
              pencere gösterilir; kaçırılmış hatırlatmalar geriye dönük
              gönderilmez. Düzeltilmiş duyurularda tarihiniz değişirse ayrıca
              bilgilendirilirsiniz.
            </p>
          </section>

          <p className="px-2 text-xs leading-relaxed text-muted">
            Muayene Hatırlatıcı bağımsız bir bilgilendirme aracıdır; resmî kurum
            değildir. Bağlayıcı olan, Bayındırlık ve Ulaştırma Bakanlığı&apos;nın
            yayımladığı duyurudur.{" "}
            <Link href="/gizlilik" className="font-semibold text-teal underline underline-offset-2 hover:text-teal-dark">
              Gizlilik
            </Link>
          </p>
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Link href="/" className={btnPrimary}>
          Başka bir plaka sorgula
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/#takvim" className={btnSecondary}>
          <CalendarDays className="size-4" aria-hidden />
          Güncel takvimi gör
        </Link>
      </div>
    </div>
  );
}
