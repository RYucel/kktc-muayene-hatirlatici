import Link from "next/link";
import {
  ArrowRight,
  BellOff,
  CheckCircle2,
  Mail,
  Send,
  Settings2,
  Trash2,
  XCircle,
} from "lucide-react";
import { PhaseBadge } from "@/components/PhaseBadge";
import { SubmitButton } from "@/components/SubmitButton";
import {
  removeSubscriptionAction,
  unsubscribeAllFromManageAction,
} from "@/app/actions/manage";
import { formatWindow } from "@/lib/domain/dates";
import type { PrefixLookup } from "@/lib/domain/schedule";
import { getManageData, type ManagedSubscription } from "@/lib/services/subscription-service";
import {
  btnGhostDanger,
  btnPrimary,
  btnSecondary,
  eyebrow,
} from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Abonelik yönetimi",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{
    kaldirildi?: string;
    dururuldu?: string;
    hata?: string;
  }>;
}

function maskEmail(address: string): string {
  const [local, domain] = address.split("@");
  if (!domain) return "•••";
  const visible = local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(3, local.length - 2))}@${domain}`;
}

function windowSummary(lookup: PrefixLookup): { text: string; hint: string } {
  const primary = lookup.primary;
  if (!primary) {
    return {
      text: "Şu an yayımlanmış özel araç listelerinde yok",
      hint: "Yeni duyuru eklendiğinde bu önek kontrol edilir ve tarih çıkarsa haber verilir.",
    };
  }
  const range = formatWindow(primary.startDate, primary.endDate);
  if (primary.phase === "upcoming") {
    return {
      text: range,
      hint:
        primary.daysUntilStart === 1
          ? "Pencere yarın başlıyor."
          : `Pencereye ${primary.daysUntilStart} gün var.`,
    };
  }
  if (primary.phase === "open") {
    return {
      text: range,
      hint:
        primary.daysUntilEnd === 0
          ? "Pencere bugün sona eriyor."
          : `Pencere şu anda açık; son güne ${primary.daysUntilEnd} gün var.`,
    };
  }
  return {
    text: range,
    hint: "Bu pencere geçmişte kaldı; yeni duyurular izleniyor.",
  };
}

function statusBadge(subscription: ManagedSubscription) {
  if (subscription.status === "active") {
    return (
      <span className="rounded-full border border-teal/20 bg-teal-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-teal">
        Aktif
      </span>
    );
  }
  if (subscription.status === "pending") {
    return (
      <span className="rounded-full border border-gold/25 bg-gold-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-gold">
        Doğrulama bekliyor
      </span>
    );
  }
  return (
    <span className="rounded-full border border-line-strong bg-paper-deep px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
      Kapalı
    </span>
  );
}

export default async function ManagePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const query = await searchParams;
  const data = await getManageData(token);

  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6 sm:py-24">
        <div className="paper-card w-full p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <XCircle className="size-7" aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-3xl leading-tight text-ink">
            Yönetim bağlantısı geçersiz
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">
            Bağlantı eksik veya değiştirilmiş olabilir. E-postanızdaki ya da
            Telegram mesajınızdaki güncel bağlantıyı kullanın.
          </p>
          <div className="mt-7 flex justify-center">
            <Link href="/" className={btnPrimary}>
              Ana sayfaya dön
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { contact, subscriptions } = data;
  const activeSubscriptions = subscriptions.filter(
    (subscription) => subscription.status === "active",
  );
  const isEmail = contact.channel === "email";

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={eyebrow}>Abonelik yönetimi</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
            Hatırlatmalarınız
          </h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
            {isEmail ? (
              <>
                <Mail className="size-4 text-teal" aria-hidden />
                E-posta: <strong className="font-semibold">{maskEmail(contact.address)}</strong>
              </>
            ) : (
              <>
                <Send className="size-4 text-teal" aria-hidden />
                Telegram sohbetiniz bağlı
              </>
            )}
          </p>
        </div>
        <Link href="/" className={btnSecondary}>
          Yeni plaka sorgula
        </Link>
      </header>

      <div className="mt-6 space-y-3">
        {query.kaldirildi ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <strong className="font-bold">{query.kaldirildi}</strong> önekine ait
              araç aboneliklerinizden kaldırıldı.
            </p>
          </div>
        ) : null}
        {query.dururuldu ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>Tüm hatırlatmalarınız durduruldu. Artık hatırlatma almayacaksınız.</p>
          </div>
        ) : null}
        {query.hata ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>İşlem tamamlanamadı. Bağlantı geçersiz olabilir ya da abonelik zaten kaldırılmış olabilir.</p>
          </div>
        ) : null}
      </div>

      {contact.status === "unsubscribed" ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-cream/70 px-5 py-4 text-sm leading-relaxed text-ink-soft">
          <BellOff className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          <p>
            Tüm hatırlatmalarınız durdurulmuş durumda. Tekrar hatırlatma almak
            isterseniz ana sayfadan plakanızı sorgulayıp aynı kanalla yeniden
            abone olabilirsiniz.
          </p>
        </div>
      ) : null}

      <section className="mt-8 space-y-4" aria-label="Abonelikleriniz">
        {subscriptions.length === 0 ? (
          <div className="paper-card p-8 text-center">
            <Settings2 className="mx-auto size-8 text-muted" aria-hidden />
            <p className="mt-3 font-display text-xl text-ink">
              Henüz kayıtlı bir aboneliğiniz yok
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              Ana sayfadan plakanızla sorgulama yaparak ilk aracınızı ekleyin.
            </p>
          </div>
        ) : (
          subscriptions.map((subscription) => {
            const summary = windowSummary(subscription.lookup);
            const primary = subscription.lookup.primary;
            const canRemove = subscription.status !== "unsubscribed";
            return (
              <article
                key={subscription.id}
                className={`paper-card p-5 sm:p-6 ${subscription.status === "unsubscribed" ? "opacity-70" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-ink font-display text-xl text-paper">
                      {subscription.prefix}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-2xl leading-none text-ink">
                          {subscription.prefix} öneki
                        </h2>
                        {statusBadge(subscription)}
                        {primary ? <PhaseBadge phase={primary.phase} /> : null}
                      </div>
                      <p className="mt-2 text-[15px] font-semibold text-ink">
                        {summary.text}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">
                        {summary.hint}
                      </p>
                    </div>
                  </div>

                  {canRemove ? (
                    <form action={removeSubscriptionAction}>
                      <input type="hidden" name="token" value={token} />
                      <input type="hidden" name="prefix" value={subscription.prefix} />
                      <SubmitButton
                        className={btnGhostDanger}
                        pendingText="Kaldırılıyor…"
                      >
                        <Trash2 className="size-4" aria-hidden />
                        Bu aracı kaldır
                      </SubmitButton>
                    </form>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>

      <div className="mt-6 rounded-2xl border border-line bg-cream/60 px-5 py-4 text-sm leading-relaxed text-ink-soft">
        <strong className="font-semibold text-ink">Başka bir araç eklemek ister misiniz?</strong>{" "}
        Ana sayfadan yeni plakanızı sorgulayın ve aynı{" "}
        {isEmail ? "e-posta adresini" : "Telegram hesabını kullanarak bağlanın"}
        ; doğrulanmış {isEmail ? "adresinizde yeni abonelik hemen aktifleşir" : "sohbetinizde yeni abonelik hemen aktifleşir"}.
      </div>

      {activeSubscriptions.length > 0 && contact.status !== "unsubscribed" ? (
        <section className="paper-card mt-8 border-danger/20 p-6 sm:p-7">
          <h2 className="font-display text-xl text-ink">Tüm hatırlatmaları durdur</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Bu işlem, {isEmail ? "e-posta adresinize" : "Telegram hesabınıza"} bağlı
            tüm araçların hatırlatmalarını durdurur. Tek tek kaldırmak isterseniz
            yukarıdaki &ldquo;Bu aracı kaldır&rdquo; düğmelerini kullanabilirsiniz.
          </p>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-bold text-danger hover:underline">
              Evet, tüm hatırlatmalarımı durdurmak istiyorum
            </summary>
            <form action={unsubscribeAllFromManageAction} className="mt-3">
              <input type="hidden" name="token" value={token} />
              <SubmitButton
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-danger px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-60"
                pendingText="Durduruluyor…"
              >
                <BellOff className="size-4" aria-hidden />
                Tümünü durdur
              </SubmitButton>
            </form>
          </details>
        </section>
      ) : null}
    </div>
  );
}
