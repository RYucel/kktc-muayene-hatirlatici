import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  RotateCcw,
  Send,
} from "lucide-react";
import { retryDeliveryAction } from "@/app/actions/admin";
import { SubmitButton } from "@/components/SubmitButton";
import type { DeliveryStatus } from "@/lib/db/schema";
import { formatDateTimeNicosia } from "@/lib/domain/dates";
import {
  getDeliveryStatusCounts,
  listDeliveries,
} from "@/lib/services/admin-service";
import { btnGhostDanger, eyebrow } from "@/lib/ui";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  sent: "Gönderildi",
  failed: "Başarısız",
  queued: "Kuyrukta",
};

const STATUS_STYLES: Record<DeliveryStatus, string> = {
  sent: "border-success/25 bg-success-soft text-success",
  failed: "border-danger/25 bg-danger-soft text-danger",
  queued: "border-gold/25 bg-gold-soft text-gold",
};

interface PageProps {
  searchParams: Promise<{
    durum?: string;
    yeniden?: string;
    hata?: string;
  }>;
}

export default async function AdminMessagesPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const statusFilter: DeliveryStatus | null =
    query.durum === "sent" || query.durum === "failed" || query.durum === "queued"
      ? query.durum
      : null;

  const [rows, counts] = await Promise.all([
    listDeliveries({ status: statusFilter, limit: 100 }),
    getDeliveryStatusCounts(),
  ]);
  const total = counts.sent + counts.failed + counts.queued;

  const tabs: Array<{ key: DeliveryStatus | null; label: string; count: number }> = [
    { key: null, label: "Tümü", count: total },
    { key: "sent", label: "Gönderildi", count: counts.sent },
    { key: "failed", label: "Başarısız", count: counts.failed },
    { key: "queued", label: "Kuyrukta", count: counts.queued },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className={eyebrow}>Mesajlar</p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
          Teslimat kayıtları
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">
          Doğrulama, karşılama ve hatırlatma mesajlarının tamamı burada
          kaydedilir. Aynı abonelik, kanal ve kampanya anahtarı yalnızca bir kez
          oluşturulur. Başarısız mesajları kayıtlı içeriğiyle yeniden
          gönderebilirsiniz.
        </p>
      </header>

      {query.yeniden ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>Mesaj yeniden gönderildi ve &ldquo;Gönderildi&rdquo; olarak işaretlendi.</p>
        </div>
      ) : null}
      {query.hata ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>Yeniden gönderilemedi: {query.hata}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = statusFilter === tab.key;
          const href = tab.key ? `/admin/mesajlar?durum=${tab.key}` : "/admin/mesajlar";
          return (
            <Link
              key={tab.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-line-strong bg-cream text-ink-soft hover:border-ink/30 hover:text-ink"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  active ? "bg-paper/20 text-paper" : "bg-paper-deep text-muted"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      <section className="paper-card overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center">
            <Mail className="mx-auto size-9 text-muted" aria-hidden />
            <p className="mt-3 font-display text-2xl text-ink">
              Bu filtrede mesaj kaydı yok
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              Bir abonelik doğrulandığında ya da hatırlatma işi çalıştığında
              gönderilen mesajlar burada listelenir.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper/60 text-xs uppercase tracking-[0.12em] text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-bold">Tarih</th>
                  <th className="px-4 py-3 font-bold">Kanal</th>
                  <th className="px-4 py-3 font-bold">Alıcı</th>
                  <th className="px-4 py-3 font-bold">İçerik</th>
                  <th className="px-4 py-3 font-bold">Kampanya</th>
                  <th className="px-4 py-3 font-bold">Durum</th>
                  <th className="px-4 py-3 font-bold">
                    <span className="sr-only">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((delivery) => (
                  <tr key={delivery.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-ink-soft">
                      {formatDateTimeNicosia(delivery.createdAt)}
                      {delivery.sentAt ? (
                        <span className="block text-muted">
                          Gönderim: {formatDateTimeNicosia(delivery.sentAt)}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                        {delivery.channel === "email" ? (
                          <Mail className="size-3.5 text-teal" aria-hidden />
                        ) : (
                          <Send className="size-3.5 text-teal" aria-hidden />
                        )}
                        {delivery.channel === "email" ? "E-posta" : "Telegram"}
                      </span>
                    </td>
                    <td className="max-w-[180px] break-all px-4 py-3.5 text-xs text-ink-soft">
                      {delivery.recipient}
                    </td>
                    <td className="max-w-sm px-4 py-3.5">
                      {delivery.subject ? (
                        <p className="font-semibold leading-snug text-ink">
                          {delivery.subject}
                        </p>
                      ) : null}
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs font-bold text-teal hover:text-teal-dark">
                          İçeriği gör
                        </summary>
                        <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-paper/60 p-3 font-sans text-xs leading-relaxed text-ink-soft">
                          {delivery.body ?? "—"}
                        </pre>
                      </details>
                    </td>
                    <td className="max-w-[160px] break-all px-4 py-3.5">
                      <code className="text-[11px] text-muted">
                        {delivery.campaignKey}
                      </code>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] ${STATUS_STYLES[delivery.status]}`}
                      >
                        {STATUS_LABELS[delivery.status]}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted">
                        {delivery.attempts} deneme
                      </span>
                      {delivery.error ? (
                        <span className="mt-1 block max-w-[200px] break-words text-[11px] leading-snug text-danger">
                          {delivery.error}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      {delivery.status === "failed" ? (
                        <form action={retryDeliveryAction}>
                          <input
                            type="hidden"
                            name="deliveryId"
                            value={delivery.id}
                          />
                          <SubmitButton
                            className={`${btnGhostDanger} px-3 py-2 text-xs`}
                            pendingText="Gönderiliyor…"
                          >
                            <RotateCcw className="size-3.5" aria-hidden />
                            Yeniden dene
                          </SubmitButton>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-muted">
        En son 100 kayıt gösteriliyor. Geliştirme ortamında <code>EMAIL_PROVIDER=console</code>{" "}
        iken e-postalar sunucu günlüğüne yazılır; gerçek gönderim için{" "}
        <code>brevo</code> veya <code>resend</code> sağlayıcısını yapılandırın.
      </p>
    </div>
  );
}
