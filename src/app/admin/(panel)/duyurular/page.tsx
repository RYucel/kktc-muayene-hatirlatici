import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Plus } from "lucide-react";
import { formatDateTimeNicosia, formatLongDate } from "@/lib/domain/dates";
import {
  listNotices,
  NOTICE_STATUS_LABELS,
} from "@/lib/services/notice-service";
import type { NoticeStatus } from "@/lib/db/schema";
import { btnPrimary, eyebrow } from "@/lib/ui";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<NoticeStatus, string> = {
  draft: "border-gold/25 bg-gold-soft text-gold",
  published: "border-teal/20 bg-teal-soft text-teal",
  archived: "border-line-strong bg-paper-deep text-muted",
};

interface PageProps {
  searchParams: Promise<{ arsivlendi?: string }>;
}

export default async function AdminNoticesPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const rows = await listNotices();

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={eyebrow}>Duyurular</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
            Resmî duyuru sürümleri
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
            Duyurular taslak olarak girilir, doğrulanır ve yayımlanır. Düzeltme
            gerektiğinde yayımlanmış sürüm düzenlenmez; yeni sürüm taslağı
            oluşturulur.
          </p>
        </div>
        <Link href="/admin/duyurular/yeni" className={btnPrimary}>
          <Plus className="size-4" aria-hidden />
          Yeni duyuru
        </Link>
      </header>

      {query.arsivlendi ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>Duyuru sürümü arşivlendi; artık ziyaretçilere gösterilmiyor.</p>
        </div>
      ) : null}

      <section className="paper-card overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto size-9 text-muted" aria-hidden />
            <p className="mt-3 font-display text-2xl text-ink">
              Henüz duyuru eklenmemiş
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              İlk resmî duyuruyu ekleyip yayımladığınızda ziyaretçiler önek
              sorgulaması yapabilir. Kurulumdan sonra <code>pnpm db:seed</code>{" "}
              ile doğrulanmış 2025–2026 ve 2026–2027 duyurularını da
              yükleyebilirsiniz.
            </p>
            <Link href="/admin/duyurular/yeni" className={`${btnPrimary} mt-5`}>
              <Plus className="size-4" aria-hidden />
              İlk duyuruyu ekle
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper/60 text-xs uppercase tracking-[0.12em] text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-3 font-bold">Dönem / Sürüm</th>
                  <th className="px-5 py-3 font-bold">Başlık</th>
                  <th className="px-5 py-3 font-bold">Durum</th>
                  <th className="px-5 py-3 font-bold">Kapsam</th>
                  <th className="px-5 py-3 font-bold">Yayım</th>
                  <th className="px-5 py-3 font-bold">
                    <span className="sr-only">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((notice) => (
                  <tr key={notice.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="font-display text-lg text-ink">
                        {notice.periodKey.replace("-", " – ")}
                      </p>
                      <p className="text-xs text-muted">Sürüm {notice.revision}</p>
                    </td>
                    <td className="max-w-sm px-5 py-4">
                      <p className="font-semibold leading-snug text-ink">
                        {notice.title}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {notice.sourceName}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLES[notice.status]}`}
                      >
                        {NOTICE_STATUS_LABELS[notice.status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-ink-soft">
                      {notice.windowCount} pencere
                      <span className="block text-xs text-muted">
                        {notice.prefixCount} önek
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-ink-soft">
                      {notice.publishedAt ? (
                        <>
                          {formatDateTimeNicosia(notice.publishedAt)}
                          {notice.publishedOn ? (
                            <span className="block text-xs text-muted">
                              Resmî: {formatLongDate(notice.publishedOn)}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-muted">Henüz yayımlanmadı</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <Link
                        href={`/admin/duyurular/${notice.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-teal transition-colors hover:bg-teal-soft"
                      >
                        {notice.status === "draft" ? "Düzenle" : "İncele"}
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
