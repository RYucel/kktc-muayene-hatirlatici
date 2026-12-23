import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Archive,
  CheckCircle2,
  CopyPlus,
  ExternalLink,
  FileText,
  Info,
  Rocket,
} from "lucide-react";
import {
  archiveNoticeAction,
  createRevisionAction,
  publishNoticeAction,
} from "@/app/actions/admin";
import {
  NoticeForm,
  type NoticeFormValues,
} from "@/components/NoticeForm";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDateTimeNicosia, formatLongDate, formatWindow } from "@/lib/domain/dates";
import { formatNoticeWindowsText } from "@/lib/domain/notice-text";
import {
  getNoticeWithSchedule,
  NOTICE_STATUS_LABELS,
} from "@/lib/services/notice-service";
import type { NoticeStatus } from "@/lib/db/schema";
import {
  btnGhostDanger,
  btnPrimary,
  btnSecondary,
  eyebrow,
} from "@/lib/ui";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<NoticeStatus, string> = {
  draft: "border-gold/25 bg-gold-soft text-gold",
  published: "border-teal/20 bg-teal-soft text-teal",
  archived: "border-line-strong bg-paper-deep text-muted",
};

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    kaydedildi?: string;
    yayinlandi?: string;
    surum?: string;
    hata?: string;
  }>;
}

export default async function AdminNoticeDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { id: idParam } = await params;
  const query = await searchParams;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const data = await getNoticeWithSchedule(id);
  if (!data) notFound();
  const { notice, windows } = data;

  const windowsText = formatNoticeWindowsText(
    windows.map((window) => ({
      startDate: window.startDate,
      endDate: window.endDate,
      prefixes: [...window.prefixes].sort(),
    })),
  );

  const formValues: NoticeFormValues = {
    periodKey: notice.periodKey,
    title: notice.title,
    publishedOn: notice.publishedOn ?? "",
    sourceName: notice.sourceName,
    sourceUrl: notice.sourceUrl,
    sourcePdfUrl: notice.sourcePdfUrl,
    notes: notice.notes ?? "",
    windowsText,
  };

  const totalPrefixes = windows.reduce(
    (sum, window) => sum + window.prefixes.length,
    0,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/duyurular"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-accent"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Duyurulara dön
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <span className={eyebrow}>
            {notice.periodKey.replace("-", " – ")} · Sürüm {notice.revision}
          </span>
          <span
            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLES[notice.status]}`}
          >
            {NOTICE_STATUS_LABELS[notice.status]}
          </span>
        </div>
        <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
          {notice.title}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {windows.length} pencere · {totalPrefixes} önek ·{" "}
          {notice.publishedAt
            ? `Sisteme yayım: ${formatDateTimeNicosia(notice.publishedAt)}`
            : "Henüz yayımlanmadı"}
        </p>
      </div>

      {query.yayinlandi ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-success/25 bg-success-soft px-5 py-4 text-sm leading-relaxed text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <strong className="font-bold">Duyuru yayımlandı.</strong> Artık
            ziyaretçilere görünüyor. Hatırlatma bildirimleri bir sonraki günlük
            çalışmada gönderilir; hemen göndermek için Genel bakış sayfasındaki
            &ldquo;Hatırlatma işini şimdi çalıştır&rdquo; düğmesini kullanın.
          </p>
        </div>
      ) : null}
      {query.kaydedildi ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-success/25 bg-success-soft px-5 py-4 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>Taslak kaydedildi.</p>
        </div>
      ) : null}
      {query.surum ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-teal/20 bg-teal-soft px-5 py-4 text-sm leading-relaxed text-teal"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Yeni sürüm taslağı önceki sürümün kopyasıyla oluşturuldu. Gerekli
            düzeltmeleri yapıp yayımladığınızda önceki sürüm arşivlenir; tarihi
            değişen veya listeden çıkarılan öneklerin abonelerine düzeltme
            bildirimi gönderilir.
          </p>
        </div>
      ) : null}
      {query.hata ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{query.hata}</p>
        </div>
      ) : null}

      {notice.status === "draft" ? (
        <>
          <section className="paper-card p-6 sm:p-8">
            <h2 className="font-display text-2xl text-ink">Taslağı düzenle</h2>
            <p className="mt-1.5 text-sm text-muted">
              Yalnızca taslaklar düzenlenebilir. Kaydettikten sonra yayımlamayı
              unutmayın.
            </p>
            <div className="mt-6">
              <NoticeForm mode="edit" noticeId={notice.id} initial={formValues} />
            </div>
          </section>

          <section className="paper-card border-teal/25 p-6 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Yayımla</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
              Yayımlamak bu sürümü ziyaretçilere açar ve aynı dönem için yayında
              olan önceki sürümü arşivler. Yayımlandıktan sonra bu sürüm
              düzenlenemez; bir düzeltme gerekirse yeni sürüm taslağı
              oluşturulur.
            </p>
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-paper/50 px-4 py-3 text-sm leading-relaxed text-ink-soft">
              <Info className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
              <p>
                Yayımlamadan önce son kontrol: yalnızca D bölümü özel araç
                önekleri girildi mi, tarih aralıkları resmî duyuruyla birebir
                aynı mı, ticari grupların önekleri yanlışlıkla eklenmedi mi?
              </p>
            </div>
            <form action={publishNoticeAction} className="mt-5">
              <input type="hidden" name="noticeId" value={notice.id} />
              <SubmitButton className={btnPrimary} pendingText="Yayımlanıyor…">
                <Rocket className="size-4" aria-hidden />
                Duyuruyu yayımla
              </SubmitButton>
            </form>
          </section>
        </>
      ) : (
        <>
          <section className="paper-card p-6 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Duyuru bilgileri</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Kaynak kurum
                </dt>
                <dd className="mt-1 font-semibold text-ink">{notice.sourceName}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Resmî yayım tarihi
                </dt>
                <dd className="mt-1 font-semibold text-ink">
                  {notice.publishedOn ? formatLongDate(notice.publishedOn) : "Belirtilmedi"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Kaynak sayfa
                </dt>
                <dd className="mt-1">
                  <a
                    href={notice.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 break-all font-semibold text-teal hover:underline"
                  >
                    {notice.sourceUrl}
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Resmî duyuru (PDF)
                </dt>
                <dd className="mt-1">
                  <a
                    href={notice.sourcePdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 break-all font-semibold text-teal hover:underline"
                  >
                    {notice.sourcePdfUrl}
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                  </a>
                </dd>
              </div>
              {notice.notes ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                    Not
                  </dt>
                  <dd className="mt-1 leading-relaxed text-ink-soft">{notice.notes}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="paper-card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl text-ink">
                Pencereler ve önekler
              </h2>
              <span className="text-sm text-muted">
                {windows.length} pencere · {totalPrefixes} önek
              </span>
            </div>
            <div className="mt-5 space-y-4">
              {windows.map((window) => (
                <article
                  key={window.id}
                  className="rounded-2xl border border-line bg-paper/40 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-xl text-ink">
                      {formatWindow(window.startDate, window.endDate)}
                    </h3>
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                      {window.prefixes.length} önek
                    </span>
                  </div>
                  <p className="mt-2.5 break-words text-sm leading-relaxed text-ink-soft">
                    {[...window.prefixes].sort().join(" · ")}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="paper-card p-6 sm:p-7">
            <h2 className="font-display text-2xl text-ink">
              {notice.status === "published" ? "Düzeltme ve arşiv" : "Yeni sürüm"}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
              {notice.status === "published"
                ? "Resmî duyuruda bir düzeltme yayımlandıysa bu sürümü değiştirmeyin; yeni sürüm taslağı oluşturup düzeltilmiş listeyi girin ve yayımlayın. Yayımladığınızda bu sürüm arşivlenir, tarihi değişen ya da listeden çıkarılan öneklerin abonelerine düzeltme mesajı gider. Değişmeyen öneklere boşuna mesaj gönderilmez."
                : "Bu arşiv sürümünün listesini kopyalayarak yeni bir taslak oluşturabilirsiniz."}
            </p>
            <div className="mt-5 flex flex-wrap items-start gap-3">
              <form action={createRevisionAction}>
                <input type="hidden" name="noticeId" value={notice.id} />
                <SubmitButton className={btnSecondary} pendingText="Oluşturuluyor…">
                  <CopyPlus className="size-4" aria-hidden />
                  {notice.status === "published"
                    ? "Yeni sürüm taslağı oluştur (düzeltme)"
                    : "Bu sürümden yeni taslak oluştur"}
                </SubmitButton>
              </form>

              {notice.status === "published" ? (
                <details className="w-full">
                  <summary className="cursor-pointer text-sm font-bold text-danger hover:underline">
                    Bu sürümü arşivle (yayından kaldır)
                  </summary>
                  <div className="mt-3 rounded-xl border border-danger/20 bg-danger-soft/60 p-4">
                    <p className="text-sm leading-relaxed text-ink-soft">
                      Arşivlenen sürüm ziyaretçilere gösterilmez. Yerine yeni bir
                      sürüm yayımlamadıysanız bu dönem için sitede sonuç
                      görünmez ve hatırlatma üretilmez.
                    </p>
                    <form action={archiveNoticeAction} className="mt-3">
                      <input type="hidden" name="noticeId" value={notice.id} />
                      <SubmitButton
                        className={btnGhostDanger}
                        pendingText="Arşivleniyor…"
                      >
                        <Archive className="size-4" aria-hidden />
                        Evet, bu sürümü arşivle
                      </SubmitButton>
                    </form>
                  </div>
                </details>
              ) : null}
            </div>
          </section>
        </>
      )}

      <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-muted">
        <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Kaynak belge OCR/çıkarım hatalarına açıktır (ör. &ldquo;VF VG&rdquo;
        gibi bitişik yazılan önekler veya bölünmüş satırlar). Yayımlamadan önce
        önek listesini resmî PDF ile satır satır karşılaştırın.
      </p>
    </div>
  );
}
