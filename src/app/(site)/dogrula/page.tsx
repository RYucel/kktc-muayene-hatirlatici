import Link from "next/link";
import { ArrowRight, CheckCircle2, Settings2, XCircle } from "lucide-react";
import { manageUrl } from "@/lib/security/links";
import { verifyEmailAndActivate } from "@/lib/services/subscription-service";
import { btnPrimary, btnSecondary } from "@/lib/ui";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "E-posta doğrulama",
};

interface PageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function VerifyPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  const result = token
    ? await verifyEmailAndActivate(token)
    : ({ ok: false } as const);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6 sm:py-24">
      {result.ok ? (
        <div className="paper-card w-full p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success">
            <CheckCircle2 className="size-7" aria-hidden />
          </span>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-success">
            Doğrulama tamamlandı
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
            E-postanız doğrulandı, aboneliğiniz aktif
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">
            Karşılama e-postasını ve abonelik yönetim bağlantınızı e-posta
            adresinize gönderdik. Muayene pencereniz yaklaşırken hatırlatmaya
            başlayacağız.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href={manageUrl(result.contactId)} className={btnPrimary}>
              <Settings2 className="size-4" aria-hidden />
              Aboneliklerimi yönet
            </Link>
            <Link href="/" className={btnSecondary}>
              Ana sayfaya dön
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      ) : (
        <div className="paper-card w-full p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <XCircle className="size-7" aria-hidden />
          </span>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-danger">
            Bağlantı kullanılamadı
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
            Bağlantı geçersiz veya süresi dolmuş
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">
            Doğrulama bağlantıları 48 saat geçerlidir. Zaten doğruladıysanız
            e-postanızdaki &ldquo;Aboneliklerimi yönet&rdquo; bağlantısını
            kullanabilirsiniz. Değilse ana sayfadan plakanızla yeniden abone
            olabilirsiniz.
          </p>
          <div className="mt-7 flex justify-center">
            <Link href="/" className={btnPrimary}>
              Ana sayfaya dön
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
