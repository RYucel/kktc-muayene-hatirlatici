"use client";

import { useActionState, useEffect } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Mail,
  Send,
} from "lucide-react";
import {
  startTelegramAction,
  subscribeEmailAction,
  type SubscribeActionState,
  type TelegramActionState,
} from "@/app/actions/subscription";
import { SubmitButton } from "./SubmitButton";
import { btnPrimary, btnTeal, inputBase, labelBase } from "@/lib/ui";

type LookupState = "upcoming" | "open" | "passed" | "not_listed";

interface SubscribePanelProps {
  prefix: string;
  state: LookupState;
  telegramEnabled: boolean;
}

const COPY: Record<LookupState, { heading: string; note: string }> = {
  upcoming: {
    heading: "Pencere yaklaşırken hatırlatalım",
    note: "Tarih açıklandığında, pencereniz başlamadan 14 gün önce, başladığı gün ve bitmeden 3 gün önce ücretsiz hatırlatma göndeririz.",
  },
  open: {
    heading: "Pencereniz açık; son günü kaçırmayın",
    note: "Aboneliğiniz hemen aktif olur ve karşılama mesajında mevcut pencereniz yer alır. Son gün yaklaşırken ayrıca hatırlatırız.",
  },
  passed: {
    heading: "Sonraki duyuruları sizin için izleyelim",
    note: "Bu önek yeni bir resmî duyuruda yer alırsa tarih açıklandığında haber veririz. Geçmiş pencereler için geriye dönük hatırlatma gönderilmez.",
  },
  not_listed: {
    heading: "Tarih açıklanınca ilk siz öğrenin",
    note: "Bu önek şu an yayımlanmış özel araç listelerinde yok. Yeni bir duyuru eklenince plakanızı kontrol edip haber veririz. Henüz açıklanmamış bir tarih göstermiyoruz.",
  },
};

export function SubscribePanel({
  prefix,
  state,
  telegramEnabled,
}: SubscribePanelProps) {
  const copy = COPY[state];
  const [emailState, emailAction] = useActionState<
    SubscribeActionState | null,
    FormData
  >(subscribeEmailAction, null);
  const [telegramState, telegramAction, telegramPending] = useActionState<
    TelegramActionState | null,
    FormData
  >(startTelegramAction, null);

  useEffect(() => {
    if (telegramState?.url) {
      window.location.assign(telegramState.url);
    }
  }, [telegramState?.url]);

  const emailSucceeded = emailState?.ok === true;

  return (
    <section
      id="abone-ol"
      aria-labelledby="subscribe-heading"
      className="paper-card p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div>
          <h2
            id="subscribe-heading"
            className="font-display text-2xl leading-tight text-ink sm:text-[28px]"
          >
            {copy.heading}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            {copy.note}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <form action={emailAction} className="space-y-2">
          <input type="hidden" name="prefix" value={prefix} />
          <label htmlFor="subscribe-email" className={labelBase}>
            E-posta adresiniz
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Mail
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                id="subscribe-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="ad@ornek.com"
                disabled={emailSucceeded}
                className={`${inputBase} pl-11`}
                aria-describedby="subscribe-email-help"
              />
            </div>
            <SubmitButton
              className={btnPrimary}
              pendingText="Gönderiliyor…"
            >
              <BellRing className="size-4" aria-hidden />
              E-posta ile hatırlat
            </SubmitButton>
          </div>
          <p id="subscribe-email-help" className="text-sm leading-relaxed text-muted">
            Doğrulama bağlantısı göndereceğiz. Siz onaylamadan hiçbir hatırlatma
            gönderilmez. Ücretsizdir; reklam veya üçüncü taraf pazarlaması yoktur.
          </p>
        </form>

        {emailState ? (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${
              emailState.ok
                ? "border-success/25 bg-success-soft text-success"
                : "border-danger/25 bg-danger-soft text-danger"
            }`}
          >
            {emailState.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            )}
            <span>{emailState.message}</span>
          </div>
        ) : null}

        {telegramEnabled ? (
          <>
            <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-muted">
              <span className="h-px flex-1 bg-line" />
              veya
              <span className="h-px flex-1 bg-line" />
            </div>

            <form action={telegramAction} className="space-y-2">
              <input type="hidden" name="prefix" value={prefix} />
              <SubmitButton
                className={`${btnTeal} w-full sm:w-auto`}
                pendingText="Telegram açılıyor…"
              >
                <Send className="size-4" aria-hidden />
                Telegram ile bağlan
              </SubmitButton>
              <p className="text-sm leading-relaxed text-muted">
                Telegram&apos;da açılan botta <strong>Başlat</strong>&apos;a
                basmanız yeterli. Bağlantı 30 dakika geçerlidir ve yalnızca bu
                cihazda bir kez kullanılır. Telegram&apos;da sohbetinizi üçüncü
                taraflarla paylaşmayın; yönetim bağlantınız da o sohbete gelir.
              </p>
              {telegramPending ? (
                <p className="text-sm text-muted">Telegram&apos;a yönlendiriliyorsunuz…</p>
              ) : null}
              {telegramState?.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{telegramState.error}</span>
                </div>
              ) : null}
            </form>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            Telegram ile abonelik bu kurulumda henüz etkin değil; e-posta ile
            abone olabilirsiniz.
          </p>
        )}
      </div>
    </section>
  );
}
