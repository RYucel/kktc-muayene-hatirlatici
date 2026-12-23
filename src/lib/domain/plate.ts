export type PrefixResult =
  | { ok: true; prefix: string }
  | { ok: false; error: string };

const TURKISH_CHAR_MAP: Record<string, string> = {
  Ç: "C",
  Ğ: "G",
  İ: "I",
  I: "I",
  Ö: "O",
  Ş: "S",
  Ü: "U",
  Â: "A",
  Î: "I",
  Û: "U",
};

/** Türkçe karakterleri sadeleştirir, boşlukları temizler ve büyük harfe çevirir. */
export function normalizePlateInput(input: string): string {
  return input
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[ÇĞİÖŞÜÂÎÛ]/g, (char) => TURKISH_CHAR_MAP[char] ?? char)
    .replace(/[\s\-_.]/g, "");
}

/**
 * Plakadan harf önekini çıkarır.
 * "K 123" -> K, "KA 123" -> KA, "ka123" -> KA.
 * Ticari/özel formatlı plakalar (ör. AA-A 123) bu sürümde kapsam dışıdır.
 */
export function extractPlatePrefix(input: string): PrefixResult {
  const normalized = normalizePlateInput(input);

  if (!normalized) {
    return { ok: false, error: "Lütfen plakanızı girin." };
  }

  const match = /^([A-Z]{1,2})(\d{1,5})$/.exec(normalized);
  if (!match) {
    return {
      ok: false,
      error:
        "Plakayı K 123 veya KA 123 gibi girin. Ticari ve özel formatlı plakalar bu sürümde kapsam dışıdır.",
    };
  }

  return { ok: true, prefix: match[1] };
}

/** URL'deki öneki normalize eder. Yalnızca 1–2 harf kabul edilir. */
export function normalizePrefixParam(input: string): string | null {
  const normalized = normalizePlateInput(input);
  if (!/^[A-Z]{1,2}$/.test(normalized)) return null;
  return normalized;
}

/** Yalnızca önek girilen hızlı örnekler için. */
export function parsePrefixOnly(input: string): string | null {
  return normalizePrefixParam(input);
}

/**
 * Sorgu formu için: tam plaka ("K 123", "KA 123") veya yalnızca önek ("KA")
 * kabul eder. Tam plaka hiçbir yere kaydedilmez; yalnızca önek döndürülür.
 */
export function extractLookupPrefix(input: string): PrefixResult {
  const normalized = normalizePlateInput(input);
  if (/^[A-Z]{1,2}$/.test(normalized)) {
    return { ok: true, prefix: normalized };
  }
  return extractPlatePrefix(input);
}
