import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  LockKeyhole,
  Mail,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PhaseBadge } from "@/components/PhaseBadge";
import { PlateLookupForm } from "@/components/PlateLookupForm";
import {
  formatLongDate,
  formatWindow,
  todayNicosia,
} from "@/lib/domain/dates";
import { getWindowPhase } from "@/lib/domain/schedule";
import { getPublishedSchedule, getScheduleStats } from "@/lib/services/schedule-repository";
import {
  bodyMuted,
  btnSecondary,
  eyebrow,
  sectionTitle,
} from "@/lib/ui";

export default async function HomePage() {
  const [stats, schedule] = await Promise.all([
    getScheduleStats(),
    getPublishedSchedule(),
  ]);
  const today = todayNicosia();
  const activeNotice = stats.activeNotice;
  const activeWindows = activeNotice
    ? schedule.windows
        .filter((window) => window.noticeId === activeNotice.id)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
    : [];

  const samplePrefixes = activeNotice
    ? activeWindows
        .flatMap((window) => schedule.prefixesByWindow.get(window.windowId) ?? [])
        .sort()
        .slice(0, 4)
    : [];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:pb-20 lg:pt-20">
          <div>
            <p className={eyebrow}>KKTC · Özel araçlar için ücretsiz</p>
            <h1 className="mt-4 font-display text-[2.5rem] leading-[1.08] tracking-[-0.01em] text-ink sm:text-5xl lg:text-[3.5rem]">
              Muayene zamanı yaklaşınca{" "}
              <span className="text-accent">size biz haber verelim.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
              Plakanızın harf önekini resmî muayene duyurularıyla eşleştiriyoruz.
              Tarih açıklandığında, pencereniz başlamadan 14 gün önce, başladığı
              gün ve bitmeden 3 gün önce e-posta ya da Telegram ile
              hatırlatıyoruz.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-ink-soft">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4 text-teal" aria-hidden />
                Ücretsiz, reklamsız
              </span>
              <span className="inline-flex items-center gap-2">
                <LockKeyhole className="size-4 text-teal" aria-hidden />
                Yalnızca plaka öneki saklanır
              </span>
              <span className="inline-flex items-center gap-2">
                <FileText className="size-4 text-teal" aria-hidden />
                Resmî duyuru kaynaklı
              </span>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-cream/70">
              <div className="px-4 py-3.5">
                <p className="font-display text-2xl text-ink">{stats.prefixCount}</p>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Plaka öneki
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="font-display text-2xl text-ink">{stats.windowCount}</p>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Muayene penceresi
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="font-display text-2xl text-ink">{stats.noticeCount}</p>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Resmî duyuru
                </p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div
              aria-hidden
              className="absolute -right-6 -top-8 hidden size-32 rounded-full border border-line-strong/70 sm:block"
            />
            <div
              aria-hidden
              className="absolute -right-2 -top-4 hidden size-20 rounded-full border border-accent/25 sm:block"
            />
            <div className="paper-card relative p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-teal-soft text-teal">
                    <CalendarDays className="size-4.5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink">Muayene pencerenizi öğrenin</p>
                    <p className="text-xs text-muted">Özel araç plakası · 10 saniye</p>
                  </div>
                </div>
                <PhaseBadge phase="upcoming" label="Ücretsiz" className="hidden sm:inline-flex" />
              </div>

              <div className="mt-6">
                <PlateLookupForm />
              </div>

              {samplePrefixes.length > 0 ? (
                <div className="mt-6 border-t border-line pt-4">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Örnek önekler
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {samplePrefixes.map((prefix) => (
                      <Link
                        key={prefix}
                        href={`/muayene/${prefix}`}
                        className="rounded-lg border border-line bg-paper px-2.5 py-1 text-sm font-bold text-ink-soft transition-colors hover:border-teal/30 hover:bg-teal-soft hover:text-teal"
                      >
                        {prefix}
                      </Link>
                    ))}
                    <Link
                      href="#takvim"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-teal hover:text-teal-dark"
                    >
                      Tüm takvim
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-line bg-cream/60 px-4 py-3 text-sm leading-relaxed text-ink-soft">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
              <p>
                <strong className="font-semibold text-ink">Ticari araç mı?</strong>{" "}
                Taksi, kiralık, minibüs, kamyonet gibi ticari grupların tarihleri
                bu sitede gösterilmez; yalnızca D bölümü özel araçlar kapsamdadır.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* NASIL ÇALIŞIR */}
      <section id="nasil-calisir" className="scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className={eyebrow}>Nasıl çalışır?</p>
            <h2 className={`${sectionTitle} mt-3`}>
              Dört adımda, kendiliğinden gelen hatırlatma
            </h2>
            <p className={`${bodyMuted} mt-3`}>
              Karmaşık üyelik yok. Plakanızın önekini kontrol edin, kanalınızı
              doğrulayın, gerisini bize bırakın.
            </p>
          </div>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: CalendarDays,
                title: "Plakanızı girin",
                text: "Tam plaka yerine yalnızca harf öneki kullanılır; örneğin KA 123 için KA. Plakanın tamamı kaydedilmez.",
              },
              {
                icon: FileText,
                title: "Resmî duyuruyla eşleşin",
                text: "Önekiniz D bölümü özel araç listesindeki bir muayene penceresine ya da yeni duyuru bekleme durumuna düşer.",
              },
              {
                icon: Mail,
                title: "Kanalınızı doğrulayın",
                text: "E-postada bağlantıya tıklarsınız; Telegram'da botu başlatırsınız. Onay olmadan hiçbir mesaj gönderilmez.",
              },
              {
                icon: BellRing,
                title: "Hatırlatmaları alın",
                text: "Tarih açıklanınca, 14 gün önce, pencerenin ilk günü ve bitmeden 3 gün önce haber veririz.",
              },
            ].map((step, index) => (
              <li key={step.title} className="paper-card relative p-5">
                <span className="font-display text-4xl text-line-strong">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-xl bg-paper text-teal">
                  <step.icon className="size-4.5" aria-hidden />
                </span>
                <h3 className="mt-3 text-base font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* GÜNCEL TAKVİM */}
      <section id="takvim" className="scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          {activeNotice ? (
            <>
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div className="max-w-2xl">
                  <p className={eyebrow}>Güncel takvim</p>
                  <h2 className={`${sectionTitle} mt-3`}>
                    {activeNotice.periodKey.replace("-", " – ")} özel araç muayene
                    pencereleri
                  </h2>
                  <p className={`${bodyMuted} mt-3`}>
                    {activeNotice.sourceName} tarafından yayımlanan duyurunun D
                    bölümü. Önekinizi aşağıdaki listede bulabilir veya yukarıdan
                    plakanızla sorgulayabilirsiniz.
                  </p>
                </div>
                <a
                  href={activeNotice.sourcePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnSecondary}
                >
                  <FileText className="size-4" aria-hidden />
                  Resmî duyuruyu aç
                  <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activeWindows.map((window) => {
                  const prefixes = [
                    ...(schedule.prefixesByWindow.get(window.windowId) ?? []),
                  ].sort();
                  const phase = getWindowPhase(
                    window.startDate,
                    window.endDate,
                    today,
                  );
                  return (
                    <article key={window.windowId} className="paper-card flex flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-[22px] leading-tight text-ink">
                          {formatWindow(window.startDate, window.endDate)}
                        </p>
                        <PhaseBadge phase={phase} className="shrink-0" />
                      </div>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                        {prefixes.length} plaka öneki
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {prefixes.slice(0, 8).map((prefix) => (
                          <Link
                            key={prefix}
                            href={`/muayene/${prefix}`}
                            className="rounded-md border border-line bg-paper px-2 py-0.5 text-xs font-bold text-ink-soft transition-colors hover:border-teal/30 hover:bg-teal-soft hover:text-teal"
                          >
                            {prefix}
                          </Link>
                        ))}
                      </div>
                      <details className="group mt-3 text-sm">
                        <summary className="cursor-pointer list-none text-xs font-bold text-teal transition-colors hover:text-teal-dark">
                          Tüm önekleri gör ({prefixes.length})
                        </summary>
                        <p className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-line bg-paper/70 p-2.5 text-xs leading-relaxed text-ink-soft">
                          {prefixes.join(" · ")}
                        </p>
                      </details>
                    </article>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-line bg-cream/70 px-5 py-4 text-sm leading-relaxed text-ink-soft sm:flex-row sm:items-center sm:justify-between">
                <p>
                  {activeNotice.publishedOn
                    ? `Duyuru yayım tarihi: ${formatLongDate(activeNotice.publishedOn)}. `
                    : ""}
                  Tarihler duyuruda yazıldığı biçimiyle aktarılmıştır; muayene
                  öncesi güncel belge ve saat bilgisi için resmî duyuruyu esas alın.
                </p>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  <Clock className="size-3.5" aria-hidden />
                  Sürüm {activeNotice.revision}
                </span>
              </div>
            </>
          ) : (
            <div className="paper-card p-8 text-center">
              <p className={eyebrow}>Güncel takvim</p>
              <h2 className={`${sectionTitle} mt-3`}>
                Henüz yayımlanmış bir duyuru yok
              </h2>
              <p className={`${bodyMuted} mx-auto mt-3 max-w-xl`}>
                Resmî duyuru sisteme eklendiğinde takvim burada görünecek.
                Önekinizi izlemeye alabilirsiniz.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* KAPSAM */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="paper-card p-6 sm:p-8">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-teal-soft text-teal">
              <CheckCircle2 className="size-5" aria-hidden />
            </span>
            <h2 className="mt-4 font-display text-2xl text-ink">Neler yapıyoruz?</h2>
            <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-teal" aria-hidden />
                D bölümündeki özel araçları, motosikletleri, hibrit ve elektrikli
                araçları kapsıyoruz.
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-teal" aria-hidden />
                Yeni duyuruları ve düzeltmeleri sürüm olarak tutar; tarihi
                değişen öneklere güncelleme mesajı göndeririz.
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-teal" aria-hidden />
                E-posta ve Telegram &mdash; ikisi de ücretsiz, reklamsız.
              </li>
            </ul>
          </div>

          <div className="paper-card p-6 sm:p-8">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <XCircle className="size-5" aria-hidden />
            </span>
            <h2 className="mt-4 font-display text-2xl text-ink">
              Neleri kapsamıyoruz?
            </h2>
            <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
              <li className="flex gap-2.5">
                <XCircle className="mt-1 size-4 shrink-0 text-gold" aria-hidden />
                Taksi, kiralık araç, minibüs, otobüs, kamyon gibi ticari gruplara
                özel araç tarihi göstermeyiz.
              </li>
              <li className="flex gap-2.5">
                <XCircle className="mt-1 size-4 shrink-0 text-gold" aria-hidden />
                Henüz yayımlanmamış dönemlerin tarihini tahmin etmeyiz. Örneğin
                2028 önekleri, yeni duyuru yayımlanana kadar &ldquo;yeni duyuru
                bekleniyor&rdquo; durumunda kalır.
              </li>
              <li className="flex gap-2.5">
                <XCircle className="mt-1 size-4 shrink-0 text-gold" aria-hidden />
                SMS veya WhatsApp göndermiyoruz; ödeme, kayıt ücreti ya da reklam
                yok.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* SSS */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className={eyebrow}>Sık sorulanlar</p>
            <h2 className={`${sectionTitle} mt-3`}>Merak edilenler</h2>
            <p className={`${bodyMuted} mt-3`}>
              Aradığınız yanıt yoksa resmî duyuruyu ya da Bayındırlık ve Ulaştırma
              Bakanlığı&apos;nın duyurularını esas alın.
            </p>
          </div>
          <div className="space-y-3">
            {[
              {
                q: "Hatırlatıcılar gerçekten ücretsiz mi?",
                a: "Evet. E-posta ve Telegram ile hatırlatmalar ücretsizdir. Kayıt için ödeme bilgisi istemeyiz, reklam göstermeyiz ve verilerinizi pazarlama amacıyla kullanmayız.",
              },
              {
                q: "Plakamın tamamı kaydediliyor mu?",
                a: "Hayır. Tam plakayı yalnızca tarayıcınızda öneki bulmak için kullanırız. Sunucuya ve adres çubuğuna yalnızca 1–2 harflik önek (K, KA gibi) gider.",
              },
              {
                q: "2028 gibi yeni bir önekim var, liste ne zaman gelir?",
                a: "Resmî duyuru yayımlanana kadar tarih gösterilmez. Önekinizi izlemeye alabilirsiniz; yeni duyuru sisteme eklendiğinde plakanızı kontrol edip tarih açıklandığında haber veririz.",
              },
              {
                q: "Ticari aracım var, neden tarihimi göstermiyor?",
                a: "Bu sürüm yalnızca D bölümü özel araçlara odaklanır. Ticari araç gruplarının tarihleri farklı bölümlerde düzenlenir ve karıştırılmaması için bu sitede gösterilmez.",
              },
              {
                q: "Hangi durumlarda mesaj alırım?",
                a: "Tarihiniz ilk kez açıklandığında, pencereniz başlamadan 14 gün önce, pencerenin başladığı gün ve bitmeden 3 gün önce. Düzeltilmiş bir duyuruda tarihiniz değişirse ayrıca bilgilendirilirsiniz. Aynı mesaj iki kez gönderilmez.",
              },
              {
                q: "Abonelikten nasıl çıkarım?",
                a: "Her e-postanın altındaki bağlantıdan tek tıkla çıkabilir veya aboneliklerinizi yönetebilirsiniz. Telegram'da bota /dur yazmanız yeterlidir.",
              },
            ].map((item) => (
              <details
                key={item.q}
                className="paper-card group px-5 py-4 open:bg-cream"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold text-ink">
                  {item.q}
                  <span
                    aria-hidden
                    className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ALT CTA */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-10 text-paper sm:px-10 sm:py-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full border border-paper/10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-28 right-24 size-56 rounded-full bg-accent/20 blur-3xl"
          />
          <div className="relative grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-accent-soft">
                Hazırsanız başlayın
              </p>
              <h2 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
                Plakanızın önekini girin, gerisini bize bırakın.
              </h2>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-paper/75">
                Kayıt ücretsiz. E-posta adresinizi doğruladıktan sonra aboneliğiniz
                aktifleşir; istediğiniz an tek tıkla ayrılırsınız.
              </p>
            </div>
            <div className="rounded-2xl bg-cream p-5 text-ink shadow-2xl sm:p-6">
              <PlateLookupForm />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
