import { describe, expect, it } from "vitest";
import {
  NOTICE_2025_2026,
  NOTICE_2026_2027,
  SEED_NOTICES,
} from "@/lib/data/private-schedule";
import {
  addDays,
  diffDays,
  formatLongDate,
  formatWindow,
  isValidIsoDate,
  toIsoDateInTimeZone,
  todayNicosia,
} from "@/lib/domain/dates";
import {
  formatNoticeWindowsText,
  parseDateToken,
  parseNoticeWindowsText,
} from "@/lib/domain/notice-text";
import {
  extractLookupPrefix,
  extractPlatePrefix,
  normalizePrefixParam,
  normalizePlateInput,
} from "@/lib/domain/plate";
import {
  getWindowPhase,
  summarizePrefixLookup,
  type ScheduleWindowView,
} from "@/lib/domain/schedule";

describe("tarih yardımcıları", () => {
  it("Europe/Nicosia takvim gününü mevsimsel saat dilimine göre hesaplar", () => {
    // Kış: UTC+2 → 31 Aralık 22:30 UTC, Kıbrıs'ta 1 Ocak 00:30
    expect(toIsoDateInTimeZone(new Date("2026-12-31T22:30:00.000Z"))).toBe(
      "2027-01-01",
    );
    // Yaz: UTC+3 → 1 Ağustos 22:00 UTC, Kıbrıs'ta 2 Ağustos 01:00
    expect(toIsoDateInTimeZone(new Date("2027-08-01T22:00:00.000Z"))).toBe(
      "2027-08-02",
    );
    expect(todayNicosia(new Date("2027-08-01T20:59:59.000Z"))).toBe("2027-08-01");
  });

  it("geçerli ISO tarihlerini doğrular", () => {
    expect(isValidIsoDate("2027-08-02")).toBe(true);
    expect(isValidIsoDate("2027-02-30")).toBe(false);
    expect(isValidIsoDate("02/08/2027")).toBe(false);
  });

  it("gün ekler ve fark hesaplar", () => {
    expect(addDays("2027-08-02", -14)).toBe("2027-07-19");
    expect(addDays("2027-08-10", -3)).toBe("2027-08-07");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(diffDays("2026-12-23", "2027-08-02")).toBe(222);
    expect(diffDays("2027-08-02", "2027-08-02")).toBe(0);
  });

  it("Türkçe tarih biçimlerini üretir", () => {
    expect(formatWindow("2027-08-02", "2027-08-10")).toBe("2–10 Ağustos 2027");
    expect(formatWindow("2027-08-20", "2027-08-31")).toBe("20–31 Ağustos 2027");
    expect(formatWindow("2027-09-24", "2027-10-07")).toBe(
      "24 Eylül – 7 Ekim 2027",
    );
    expect(formatWindow("2026-12-28", "2027-01-06")).toBe(
      "28 Aralık 2026 – 6 Ocak 2027",
    );
    expect(formatWindow("2027-08-02", "2027-08-02")).toBe("2 Ağustos 2027");
    expect(formatLongDate("2027-11-05")).toBe("5 Kasım 2027");
  });
});

describe("plaka öneki çıkarma", () => {
  it("tam plakadan yalnızca harf önekini döndürür", () => {
    expect(extractPlatePrefix("K 123")).toEqual({ ok: true, prefix: "K" });
    expect(extractPlatePrefix("ka123")).toEqual({ ok: true, prefix: "KA" });
    expect(extractPlatePrefix("KA-123")).toEqual({ ok: true, prefix: "KA" });
    expect(extractPlatePrefix("  K A 123 ")).toEqual({ ok: true, prefix: "KA" });
    expect(extractPlatePrefix("KA 12345")).toEqual({ ok: true, prefix: "KA" });
    expect(extractPlatePrefix("Ç 123")).toEqual({ ok: true, prefix: "C" });
  });

  it("geçersiz veya ticari formatlı plakaları reddeder", () => {
    expect(extractPlatePrefix("").ok).toBe(false);
    expect(extractPlatePrefix("123").ok).toBe(false);
    expect(extractPlatePrefix("ABC 123").ok).toBe(false);
    expect(extractPlatePrefix("AA-A 123").ok).toBe(false);
    expect(extractPlatePrefix("K 123456").ok).toBe(false);
    expect(extractPlatePrefix("KA").ok).toBe(false);
  });

  it("sorgu formu yalnızca önek girmeye de izin verir", () => {
    expect(extractLookupPrefix("KA")).toEqual({ ok: true, prefix: "KA" });
    expect(extractLookupPrefix("k")).toEqual({ ok: true, prefix: "K" });
    expect(extractLookupPrefix("KA 123")).toEqual({ ok: true, prefix: "KA" });
    expect(extractLookupPrefix("123").ok).toBe(false);
  });

  it("URL önek parametresini normalize eder", () => {
    expect(normalizePrefixParam("ka")).toBe("KA");
    expect(normalizePrefixParam(" K ")).toBe("K");
    expect(normalizePrefixParam("K 123")).toBeNull();
    expect(normalizePrefixParam("ABC")).toBeNull();
    expect(normalizePrefixParam("<script>")).toBeNull();
    expect(normalizePlateInput("ÇĞİÖŞÜ")).toBe("CGIOSU");
  });
});

describe("pencere durumu", () => {
  const base: Omit<ScheduleWindowView, "windowId" | "startDate" | "endDate"> = {
    noticeId: 1,
    periodKey: "2026-2027",
    revision: 1,
    noticeTitle: "Test duyurusu",
    sourceName: "Kaynak",
    sourceUrl: "https://example.com",
    sourcePdfUrl: "https://example.com/duyuru.pdf",
    publishedOn: null,
  };

  it("açık, yaklaşan ve geçmiş durumlarını sıralar", () => {
    expect(getWindowPhase("2027-08-02", "2027-08-10", "2027-08-01")).toBe(
      "upcoming",
    );
    expect(getWindowPhase("2027-08-02", "2027-08-10", "2027-08-02")).toBe("open");
    expect(getWindowPhase("2027-08-02", "2027-08-10", "2027-08-05")).toBe("open");
    expect(getWindowPhase("2027-08-02", "2027-08-10", "2027-08-11")).toBe(
      "passed",
    );
  });

  it("önceliği açık > yaklaşan > en son geçmiş olarak belirler", () => {
    const windows: ScheduleWindowView[] = [
      { ...base, windowId: 1, startDate: "2026-08-03", endDate: "2026-08-11" },
      { ...base, windowId: 2, startDate: "2027-08-02", endDate: "2027-08-10" },
      { ...base, windowId: 3, startDate: "2027-08-11", endDate: "2027-08-19" },
    ];

    const before = summarizePrefixLookup("K", windows, "2027-07-20");
    expect(before.state).toBe("upcoming");
    expect(before.primary?.windowId).toBe(2);
    expect(before.upcoming?.daysUntilStart).toBe(13);
    expect(before.latestPassed?.windowId).toBe(1);

    const open = summarizePrefixLookup("K", windows, "2027-08-12");
    expect(open.state).toBe("open");
    expect(open.primary?.windowId).toBe(3);

    const passed = summarizePrefixLookup("K", windows, "2027-12-01");
    expect(passed.state).toBe("passed");
    expect(passed.primary?.windowId).toBe(3);
    expect(passed.upcoming).toBeNull();
  });

  it("hiç pencere yoksa not_listed döner", () => {
    const lookup = summarizePrefixLookup("ZZ", [], "2027-01-01");
    expect(lookup.state).toBe("not_listed");
    expect(lookup.primary).toBeNull();
  });
});

describe("resmî duyuru verisi", () => {
  it("2026 ve 2027 duyuruları beklenen pencere ve önek sayılarına sahiptir", () => {
    expect(NOTICE_2025_2026.windows).toHaveLength(8);
    expect(NOTICE_2026_2027.windows).toHaveLength(8);

    const count = (notice: typeof NOTICE_2025_2026) =>
      notice.windows.reduce((sum, window) => sum + window.prefixes.length, 0);

    expect(count(NOTICE_2025_2026)).toBe(148);
    expect(count(NOTICE_2026_2027)).toBe(145);
  });

  it("önekler geçerli, tekil ve pencereler tarihsel olarak tutarlıdır", () => {
    for (const notice of SEED_NOTICES) {
      const seen = new Set<string>();
      let previousEnd = "";
      for (const window of notice.windows) {
        expect(isValidIsoDate(window.startDate)).toBe(true);
        expect(isValidIsoDate(window.endDate)).toBe(true);
        expect(window.startDate <= window.endDate).toBe(true);
        if (previousEnd) {
          expect(window.startDate > previousEnd).toBe(true);
        }
        previousEnd = window.endDate;

        expect(window.prefixes.length).toBeGreaterThan(0);
        for (const prefix of window.prefixes) {
          expect(prefix).toMatch(/^[A-Z]{1,2}$/);
          expect(seen.has(prefix)).toBe(false);
          seen.add(prefix);
        }
      }
    }
  });

  it("2026 ve 2027 önek kümeleri çakışmaz (3 yıllık döngü)", () => {
    const prefixes2026 = new Set(
      NOTICE_2025_2026.windows.flatMap((window) => window.prefixes),
    );
    const prefixes2027 = NOTICE_2026_2027.windows.flatMap(
      (window) => window.prefixes,
    );
    const overlap = prefixes2027.filter((prefix) => prefixes2026.has(prefix));
    expect(overlap).toEqual([]);
    expect(prefixes2026.size).toBe(148);
    expect(prefixes2027).toHaveLength(145);
  });

  it("2027 pencere sınırları resmî duyurudaki tarihlerdir", () => {
    expect(NOTICE_2026_2027.windows.map((window) => [window.startDate, window.endDate])).toEqual([
      ["2027-08-02", "2027-08-10"],
      ["2027-08-11", "2027-08-19"],
      ["2027-08-20", "2027-08-31"],
      ["2027-09-01", "2027-09-10"],
      ["2027-09-13", "2027-09-23"],
      ["2027-09-24", "2027-10-07"],
      ["2027-10-08", "2027-10-21"],
      ["2027-10-22", "2027-11-05"],
    ]);
    expect(NOTICE_2025_2026.windows.map((window) => [window.startDate, window.endDate])).toEqual([
      ["2026-08-03", "2026-08-11"],
      ["2026-08-12", "2026-08-20"],
      ["2026-08-21", "2026-09-01"],
      ["2026-09-02", "2026-09-14"],
      ["2026-09-15", "2026-09-25"],
      ["2026-09-28", "2026-10-09"],
      ["2026-10-12", "2026-10-23"],
      ["2026-10-26", "2026-11-09"],
    ]);
  });
});

describe("duyuru penceresi metni ayrıştırma", () => {
  it("tarih anahtarlarını farklı biçimlerden okur", () => {
    expect(parseDateToken("02/08/2027")).toBe("2027-08-02");
    expect(parseDateToken("2.8.2027")).toBe("2027-08-02");
    expect(parseDateToken("2027-08-02")).toBe("2027-08-02");
    expect(parseDateToken("31/02/2027")).toBeNull();
    expect(parseDateToken("yarın")).toBeNull();
  });

  it("2027 duyurusu metne yazılıp aynı şekilde geri okunur", () => {
    const text = formatNoticeWindowsText(NOTICE_2026_2027.windows);
    const parsed = parseNoticeWindowsText(text);
    expect(parsed.errors).toEqual([]);
    expect(parsed.windows).toEqual(NOTICE_2026_2027.windows);
  });

  it("yorumları, virgüllü önekleri ve aynı satırdaki önekleri işler", () => {
    const parsed = parseNoticeWindowsText(`
      # 2027 listesi
      02/08/2027 - 10/08/2027 K, L, M
      N   P

      11.08.2027 – 19.08.2027
      DM;DN  # ticari değil, özel
      invalid-token
    `);
    expect(parsed.windows).toEqual([
      { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K", "L", "M", "N", "P"] },
      { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["DM", "DN"] },
    ]);
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.errors[0]).toContain("invalid-token");
  });

  it("tarih satırı olmadan gelen önekleri hata olarak bildirir", () => {
    const parsed = parseNoticeWindowsText("K L M");
    expect(parsed.windows).toEqual([]);
    expect(parsed.errors).toHaveLength(1);
  });

  it("geçersiz veya ters tarih aralıklarını bildirir", () => {
    const parsed = parseNoticeWindowsText("10/08/2027 - 02/08/2027\nK");
    expect(parsed.errors.some((error) => error.includes("sonra olamaz"))).toBe(true);

    const invalid = parseNoticeWindowsText("31/02/2027 - 10/08/2027\nK");
    expect(invalid.errors.some((error) => error.includes("geçersiz"))).toBe(true);
  });
});
