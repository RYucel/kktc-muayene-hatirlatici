import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  NoticeForm,
  type NoticeFormValues,
} from "@/components/NoticeForm";
import { SEED_NOTICES, type SeedNotice } from "@/lib/data/private-schedule";
import { formatNoticeWindowsText } from "@/lib/domain/notice-text";
import { eyebrow } from "@/lib/ui";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ sablon?: string }>;
}

const EMPTY: NoticeFormValues = {
  periodKey: "",
  title: "",
  publishedOn: "",
  sourceName: "Bayındırlık ve Ulaştırma Bakanlığı",
  sourceUrl: "http://bub.gov.ct.tr/",
  sourcePdfUrl: "",
  notes: "",
  windowsText: "",
};

function seedToValues(seed: SeedNotice): NoticeFormValues {
  return {
    periodKey: seed.periodKey,
    title: seed.title,
    publishedOn: seed.publishedOn ?? "",
    sourceName: seed.sourceName,
    sourceUrl: seed.sourceUrl,
    sourcePdfUrl: seed.sourcePdfUrl,
    notes: seed.notes,
    windowsText: formatNoticeWindowsText(seed.windows),
  };
}

export default async function NewNoticePage({ searchParams }: PageProps) {
  const query = await searchParams;
  const prefill = query.sablon
    ? SEED_NOTICES.find((seed) => seed.periodKey === query.sablon)
    : undefined;
  const templateSeed = SEED_NOTICES.find((seed) => seed.periodKey === "2026-2027");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/admin/duyurular"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-accent"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Duyurulara dön
        </Link>
        <p className={`${eyebrow} mt-5`}>Yeni duyuru</p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
          Duyuru taslağı oluştur
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Resmî duyurunun D bölümünü (özel araçlar, motosikletler, hibrit ve
          elektrikliler) dikkatle girin. Kaydettiğinizde taslak oluşur;
          yayımlamadan önce önekleri ve tarihleri resmî belgeyle karşılaştırın.
        </p>
      </div>

      <section className="paper-card p-6 sm:p-8">
        <NoticeForm
          mode="create"
          initial={prefill ? seedToValues(prefill) : EMPTY}
          template={
            templateSeed
              ? {
                  label: "2026–2027 şablonunu yükle",
                  values: seedToValues(templateSeed),
                }
              : undefined
          }
        />
      </section>
    </div>
  );
}
