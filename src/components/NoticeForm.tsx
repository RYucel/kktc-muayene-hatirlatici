"use client";

import { useActionState, useState } from "react";
import { AlertCircle, FileText, Save, Sparkles } from "lucide-react";
import { saveNoticeAction, type NoticeFormState } from "@/app/actions/admin";
import { SubmitButton } from "./SubmitButton";
import { btnPrimary, btnSecondary, inputBase, labelBase } from "@/lib/ui";

export interface NoticeFormValues {
  periodKey: string;
  title: string;
  publishedOn: string;
  sourceName: string;
  sourceUrl: string;
  sourcePdfUrl: string;
  notes: string;
  windowsText: string;
}

interface NoticeFormProps {
  mode: "create" | "edit";
  noticeId?: number;
  initial: NoticeFormValues;
  template?: { label: string; values: NoticeFormValues };
}

export function NoticeForm({
  mode,
  noticeId,
  initial,
  template,
}: NoticeFormProps) {
  const [values, setValues] = useState<NoticeFormValues>(initial);
  const [state, formAction] = useActionState<NoticeFormState | null, FormData>(
    saveNoticeAction,
    null,
  );

  function update<K extends keyof NoticeFormValues>(
    key: K,
    value: NoticeFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="space-y-6">
      {noticeId ? <input type="hidden" name="noticeId" value={noticeId} /> : null}

      {state?.errors && state.errors.length > 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-danger"
        >
          <p className="flex items-center gap-2 font-bold">
            <AlertCircle className="size-4" aria-hidden />
            Kaydedilemedi. Lütfen aşağıdaki hataları düzeltin:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {state.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {template ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-teal/20 bg-teal-soft px-5 py-4 text-sm text-teal sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong className="font-bold">Hızlı başlangıç:</strong> Doğrulanmış bir
            duyurunun alanlarını şablon olarak yükleyip üzerinde değişiklik
            yapabilirsiniz.
          </p>
          <button
            type="button"
            className={`${btnSecondary} shrink-0 border-teal/25 text-teal hover:border-teal/40 hover:bg-cream`}
            onClick={() => setValues(template.values)}
          >
            <Sparkles className="size-4" aria-hidden />
            {template.label}
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="periodKey" className={labelBase}>
            Dönem anahtarı *
          </label>
          <input
            id="periodKey"
            name="periodKey"
            type="text"
            required
            value={values.periodKey}
            onChange={(event) => update("periodKey", event.target.value)}
            placeholder="2027-2028"
            pattern="\d{4}-\d{4}"
            className={inputBase}
          />
          <p className="mt-1.5 text-xs text-muted">
            YYYY-YYYY biçiminde. Örn. 2026-2027 duyurusu 2027 yılı pencerelerini
            içerir.
          </p>
        </div>
        <div>
          <label htmlFor="publishedOn" className={labelBase}>
            Resmî yayım tarihi (isteğe bağlı)
          </label>
          <input
            id="publishedOn"
            name="publishedOn"
            type="date"
            value={values.publishedOn}
            onChange={(event) => update("publishedOn", event.target.value)}
            className={inputBase}
          />
          <p className="mt-1.5 text-xs text-muted">
            Duyuruda yazmıyorsa boş bırakın; uydurma tarih girmeyin.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="title" className={labelBase}>
          Duyuru başlığı *
        </label>
        <input
          id="title"
          name="title"
          type="text"
          required
          minLength={5}
          maxLength={200}
          value={values.title}
          onChange={(event) => update("title", event.target.value)}
          placeholder="2027–2028 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru"
          className={inputBase}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="sourceName" className={labelBase}>
            Kaynak kurum *
          </label>
          <input
            id="sourceName"
            name="sourceName"
            type="text"
            required
            value={values.sourceName}
            onChange={(event) => update("sourceName", event.target.value)}
            placeholder="Bayındırlık ve Ulaştırma Bakanlığı"
            className={inputBase}
          />
        </div>
        <div>
          <label htmlFor="sourceUrl" className={labelBase}>
            Kaynak sayfa bağlantısı *
          </label>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            required
            value={values.sourceUrl}
            onChange={(event) => update("sourceUrl", event.target.value)}
            placeholder="https://…"
            className={inputBase}
          />
        </div>
      </div>

      <div>
        <label htmlFor="sourcePdfUrl" className={labelBase}>
          Resmî duyuru (PDF) bağlantısı *
        </label>
        <input
          id="sourcePdfUrl"
          name="sourcePdfUrl"
          type="url"
          required
          value={values.sourcePdfUrl}
          onChange={(event) => update("sourcePdfUrl", event.target.value)}
          placeholder="https://…/muayene.pdf"
          className={inputBase}
        />
      </div>

      <div>
        <label htmlFor="windowsText" className={labelBase}>
          Muayene pencereleri ve önekler *
        </label>
        <textarea
          id="windowsText"
          name="windowsText"
          required
          rows={18}
          value={values.windowsText}
          onChange={(event) => update("windowsText", event.target.value)}
          spellCheck={false}
          placeholder={
            "02/08/2027 - 10/08/2027\nK L M N P R S\n\n11/08/2027 - 19/08/2027\nDM DN DP DR"
          }
          className={`${inputBase} font-mono text-[13px] leading-relaxed`}
        />
        <div className="mt-2 space-y-1 text-xs leading-relaxed text-muted">
          <p>
            Her pencere iki parçadan oluşur: tarih aralığı satırı
            (<code>GG/AA/YYYY - GG/AA/YYYY</code> veya <code>YYYY-MM-DD</code>) ve
            ardından gelen önek satırları. Önekler boşluk, virgül veya noktalı
            virgülle ayrılabilir. Pencereleri boş satırla ayırın.{" "}
            <code>#</code> ile yorum yazabilirsiniz.
          </p>
          <p>
            Yalnızca D bölümü (özel araçlar, motosikletler, hibrit ve
            elektrikliler) girilmelidir. Ticari grupların önekleri bu alana
            eklenmez.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="notes" className={labelBase}>
          Yönetici notu (isteğe bağlı)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          value={values.notes}
          onChange={(event) => update("notes", event.target.value)}
          placeholder="Kaynak belge, sayfa numarası, doğrulama notları…"
          className={inputBase}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <SubmitButton className={btnPrimary} pendingText="Kaydediliyor…">
          <Save className="size-4" aria-hidden />
          {mode === "create" ? "Taslak olarak kaydet" : "Değişiklikleri kaydet"}
        </SubmitButton>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <FileText className="size-3.5" aria-hidden />
          Taslaklar yayımlanana kadar ziyaretçilere görünmez.
        </span>
      </div>
    </form>
  );
}
