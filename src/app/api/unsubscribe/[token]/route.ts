import { unsubscribeAllByToken } from "@/lib/services/subscription-service";

export const dynamic = "force-dynamic";

const TEXT_HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store",
};

/**
 * E-posta istemcilerinin "List-Unsubscribe-Post" (RFC 8058) tek tıkla çıkış
 * isteği için. Yalnızca POST kabul eder; GET isteğiyle abonelik iptal edilmez.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const result = await unsubscribeAllByToken(token, "unsubscribe");
  if (!result.ok) {
    return new Response("Bağlantı geçersiz.", {
      status: 400,
      headers: TEXT_HEADERS,
    });
  }
  return new Response("Abonelikleriniz durduruldu.", {
    status: 200,
    headers: TEXT_HEADERS,
  });
}
