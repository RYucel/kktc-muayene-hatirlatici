import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  Play,
  Send,
  Users,
} from "lucide-react";
import { runRemindersAction } from "@/app/actions/admin";
import { PhaseBadge } from "@/components/PhaseBadge";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDateTimeNicosia, formatWindow } from "@/lib/domain/dates";
import { getAdminStats } from "@/lib/services/admin-service";
import { btnPrimary, btnSecondary, eyebrow } from "@/lib/ui";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    islem?: string;
    bugun?: string;
    aday?: string;
    gonderilen?: string;
    atlanan?: string;
    basarisiz?: string;
  }>;
}

const DELIVERY_LABELS: Record<string, string> = {
  sent: "Gönderildi",
  failed: "Başarısız",
  queued: "Kuyrukta",
};

function toCount(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export default async function AdminDashboardPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const stats = await getAdminStats();

  const statsCards = [
    {
      label: "Aktif abonelik",
      value: stats.activeSubscriptionCount,
      hint: `${stats.pendingSubscriptionCount} doğrulama bekliyor`,
      icon: BellRing,
      tone: "bg-teal-soft text-teal",
    },
    {
      label: "Aktif iletişim kişisi",
      value: stats.activeContactCount,
      hint: `${stats.pendingContactCount} e-posta doğrulanmamış`,
      icon: Users,
      tone: "bg-accent-soft text-accent",
    },
    {
      label: "Yayında duyuru",
      value: stats.publishedNoticeCount,
      hint: `Toplam ${stats.noticeCount} sürüm · ${stats.windowCount} pencere`,
      icon: FileText,
      tone: "bg-gold-soft text-gold",
    },
    {
      label: "Gönderilen mesaj",
      value: stats.deliveriesByStatus.sent,
      hint: `${stats.deliveriesByStatus.failed} başarısız · ${stats.deliveriesByStatus.queued} kuyrukta`,
      icon: Send,
      tone: "bg-teal-soft text-teal",
    },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={eyebrow}>Genel bakış</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
            Yönetim paneli
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Bugün (Kıbrıs): {stats.today} · Toplam {stats.prefixCount} önek kaydı
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/duyurular/yeni" className={btnPrimary}>
            <FileText className="size-4" aria-hidden />
            Yeni duyuru
          </Link>
          <Link href="/admin/mesajlar" className={btnSecondary}>
            <Mail className="size-4" aria-hidden />
            Mesaj kayıtları
          </Link>
        </div>
      </header>

      {query.islem ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-success/25 bg-success-soft px-5 py-4 text-sm text-success"
        >
          <span className="inline-flex items-center gap-2 font-bold">
            <CheckCircle2 className="size-4" aria-hidden />
            Hatırlatma işi çalıştırıldı
          </span>
          <span>Tarih: {query.bugun ?? stats.today}</span>
          <span>Aday: {toCount(query.aday)}</span>
          <span>Gönderildi: {toCount(query.gonderilen)}</span>
          <span>Atlandı (zaten gönderilmiş): {toCount(query.atlanan)}</span>
          <span>Başarısız: {toCount(query.basarisiz)}</span>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Özet">
        {statsCards.map((card) => (
          <div key={card.label} className="paper-card p-5">
            <span
              className={`flex size-10 items-center justify-center rounded-xl ${card.tone}`}
            >
              <card.icon className="size-5" aria-hidden />
            </span>
            <p className="mt-3 font-display text-4xl leading-none text-ink">
              {card.value}
            </p>
            <p className="mt-2 text-sm font-bold text-ink">{card.label}</p>
            <p className="mt-0.5 text-xs text-muted">{card.hint}</p>
          </div>
        ))}
      </section>

      <section className="paper-card p-6 sm:p-7" aria-labelledby="run-heading">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <h2
              id="run-heading"
              className="flex items-center gap-2.5 font-display text-2xl text-ink"
            >
              <Clock className="size-5 text-teal" aria-hidden />
              Günlük hatırlatma işi
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              İş her gün <strong>05:00 UTC (08:00 Kıbrıs)</strong> saatinde Vercel
              Cron ile çalışır. Yeni duyuru/düzeltme bildirimlerini ve T-14,
              pencere başlangıcı, bitişten 3 gün önce hatırlatmalarını gönderir.
              Aynı abonelik, kanal ve kampanya anahtarı ikinci kez gönderilmez;
              başarısız mesajları Mesajlar sayfasından yeniden deneyebilirsiniz.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Yeni bir duyuruyu yayımladıktan sonra hatırlatmaların hemen
              gitmesini istiyorsanız bu düğmeyi kullanın. İş idempotenttir;
              birden fazla kez çalıştırmak mükerrer mesaj üretmez.
            </p>
          </div>
          <form action={runRemindersAction} className="shrink-0">
            <SubmitButton className={btnPrimary} pendingText="Çalıştırılıyor…">
              <Play className="size-4" aria-hidden />
              Hatırlatma işini şimdi çalıştır
            </SubmitButton>
          </form>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="paper-card p-6" aria-labelledby="windows-heading">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="windows-heading"
              className="flex items-center gap-2.5 font-display text-2xl text-ink"
            >
              <CalendarDays className="size-5 text-accent" aria-hidden />
              Yaklaşan pencereler
            </h2>
            <Link
              href="/admin/duyurular"
              className="text-sm font-semibold text-teal hover:text-teal-dark"
            >
              Duyurular
            </Link>
          </div>

          {stats.upcomingWindows.length === 0 ? (
            <p className="mt-5 rounded-xl border border-line bg-paper/50 px-4 py-6 text-center text-sm text-muted">
              Yayımlanmış duyurularda yaklaşan veya açık bir pencere yok.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.12em] text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2.5 pr-3 font-bold">Pencere</th>
                    <th className="py-2.5 pr-3 font-bold">Dönem</th>
                    <th className="py-2.5 pr-3 font-bold">Önek</th>
                    <th className="py-2.5 font-bold">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {stats.upcomingWindows.map((window) => (
                    <tr key={window.windowId}>
                      <td className="py-3 pr-3 font-semibold text-ink">
                        {formatWindow(window.startDate, window.endDate)}
                      </td>
                      <td className="py-3 pr-3 text-ink-soft">
                        {window.periodKey.replace("-", " – ")}
                      </td>
                      <td className="py-3 pr-3 text-ink-soft">
                        <span className="font-semibold text-ink">
                          {window.prefixCount}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {window.prefixPreview.join(" · ")}
                          {window.prefixCount > window.prefixPreview.length
                            ? " …"
                            : ""}
                        </span>
                      </td>
                      <td className="py-3">
                        <PhaseBadge phase={window.phase} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="paper-card p-6" aria-labelledby="recent-heading">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="recent-heading"
              className="flex items-center gap-2.5 font-display text-2xl text-ink"
            >
              <Mail className="size-5 text-teal" aria-hidden />
              Son mesajlar
            </h2>
            <Link
              href="/admin/mesajlar"
              className="text-sm font-semibold text-teal hover:text-teal-dark"
            >
              Tümü
            </Link>
          </div>

          {stats.recentDeliveries.length === 0 ? (
            <p className="mt-5 rounded-xl border border-line bg-paper/50 px-4 py-6 text-center text-sm text-muted">
              Henüz mesaj kaydı yok.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {stats.recentDeliveries.map((delivery) => (
                <li key={delivery.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                      delivery.status === "sent"
                        ? "bg-success-soft text-success"
                        : delivery.status === "failed"
                          ? "bg-danger-soft text-danger"
                          : "bg-gold-soft text-gold"
                    }`}
                  >
                    {delivery.status === "failed" ? (
                      <AlertCircle className="size-4" aria-hidden />
                    ) : delivery.channel === "email" ? (
                      <Mail className="size-4" aria-hidden />
                    ) : (
                      <Send className="size-4" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {delivery.subject ?? delivery.campaignKey}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {delivery.recipient} · {DELIVERY_LABELS[delivery.status]} ·{" "}
                      {formatDateTimeNicosia(delivery.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
