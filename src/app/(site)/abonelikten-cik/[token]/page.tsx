import Link from "next/link";
import { ArrowRight, BellOff, CheckCircle2, Settings2, XCircle } from "lucide-react";
import { confirmUnsubscribeAction } from "@/app/actions/manage";
import { SubmitButton } from "@/components/SubmitButton";
import { manageUrl } from "@/lib/security/links";
import { verifyToken } from "@/lib/security/tokens";
import { btnPrimary, btnSecondary } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Abonelikten çık",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tamam?: string }>;
}

export default async function UnsubscribePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const query = await searchParams;
  const payload = verifyToken(token, "unsubscribe");
  const contactId = payload && typeof payload.cid === "number" ? payload.cid : null;
  const completed = query.tamam === "1";

  if (!contactId) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6 sm:py-24">
        <div className="paper-card w-full p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <XCircle className="size-7" aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-3xl leading-tight text-ink">
            Bağlantı geçersiz
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">
            Bu çıkış bağlantısı kullanılamıyor. Hatırlatma almak istemiyorsanız
            e-postanızdaki veya Telegram mesajınızdaki güncel bağlantıyı
            kullanabilir ya da Telegram&apos;da bota <strong>/dur</strong> yazabilirsiniz.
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

  if (completed) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6 sm:py-24">
        <div className="paper-card w-full p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success">
            <CheckCircle2 className="size-7" aria-hidden />
          </span>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-success">
            İşlem tamamlandı
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
            Hatırlatmalarınız durduruldu
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">
            Bu kanala bağlı tüm araçların hatırlatmaları kapatıldı. Fikriniz
            değişirse ana sayfadan yeniden abone olabilirsiniz; eski verilerinizle
            ilgili talepleriniz için gizlilik sayfamıza göz atın.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/" className={btnPrimary}>
              Ana sayfaya dön
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/gizlilik" className={btnSecondary}>
              Gizlilik
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6 sm:py-24">
      <div className="paper-card w-full p-8 sm:p-10">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <BellOff className="size-7" aria-hidden />
        </span>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-danger">
          Abonelikten çık
        </p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
          Tüm hatırlatmalarınızı durdurmak üzeresiniz
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          Bu bağlantı, bu e-posta adresine veya Telegram sohbetine bağlı{" "}
          <strong className="font-semibold text-ink">tüm araçların</strong>{" "}
          hatırlatmalarını durdurur. Onaylamak için aşağıdaki düğmeye basın.
        </p>
        <form action={confirmUnsubscribeAction} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <SubmitButton
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-danger px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            pendingText="Durduruluyor…"
          >
            <BellOff className="size-4" aria-hidden />
            Evet, tüm hatırlatmaları durdur
          </SubmitButton>
        </form>
        <div className="mt-6 border-t border-line pt-4 text-sm leading-relaxed text-ink-soft">
          Yalnızca bir aracı kaldırmak istiyorsanız{" "}
          <Link
            href={manageUrl(contactId)}
            className="inline-flex items-center gap-1 font-semibold text-teal underline underline-offset-2 hover:text-teal-dark"
          >
            <Settings2 className="size-3.5" aria-hidden />
            abonelik yönetim sayfanızı
          </Link>{" "}
          kullanabilirsiniz.
        </div>
      </div>
    </div>
  );
}
