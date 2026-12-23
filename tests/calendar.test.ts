import { describe, expect, it } from "vitest";
import {
  buildCalendarIcs,
  buildGoogleCalendarUrl,
  calendarEventDescription,
  type CalendarEventInput,
} from "@/lib/domain/calendar";

const baseInput: CalendarEventInput = {
  prefix: "K",
  startDate: "2027-08-02",
  endDate: "2027-08-10",
  periodLabel: "2026 – 2027",
  revision: 1,
  noticeTitle: "2026–2027 Yılı Motorlu Araçlar Muayenesi",
  sourceName: "Bayındırlık ve Ulaştırma Bakanlığı",
  sourcePdfUrl: "https://bub.gov.ct.tr/duyuru.pdf",
  resultUrl: "https://muayene.example/muayene/K",
};

function unfoldIcs(ics: string): string {
  return ics.replaceAll("\r\n ", "");
}

describe("takvime ekleme bağlantıları", () => {
  it("Google Takvim bağlantısını tüm gün etkinliği olarak üretir", () => {
    const url = buildGoogleCalendarUrl(baseInput);
    const parsed = new URL(url);

    expect(parsed.origin + parsed.pathname).toBe(
      "https://calendar.google.com/calendar/render",
    );
    expect(parsed.searchParams.get("action")).toBe("TEMPLATE");
    expect(parsed.searchParams.get("text")).toBe(
      "Muayene penceresi · K plakası",
    );
    // Google Takvim'de bitiş tarihi hariçtir: 10 Ağustos dahil olsun diye 11 Ağustos.
    expect(parsed.searchParams.get("dates")).toBe("20270802/20270811");
    expect(parsed.searchParams.get("ctz")).toBe("Europe/Nicosia");

    const details = parsed.searchParams.get("details") ?? "";
    expect(details).toContain("2–10 Ağustos 2027");
    expect(details).toContain(baseInput.resultUrl);
    expect(details).toContain(baseInput.sourcePdfUrl);
  });

  it("etkinlik açıklaması plakanın tamamını değil öneki içerir", () => {
    const description = calendarEventDescription(baseInput);
    expect(description).toContain("K harf önekiyle başlayan özel araçlar");
    expect(description).toContain("bağlayıcı olan resmî duyurudur");
  });
});

describe("ICS takvim dosyası", () => {
  it("pencerenin tamamını tüm gün etkinliği ve üç hatırlatma alarmı olarak yazar", () => {
    const ics = buildCalendarIcs(baseInput, {
      now: new Date("2027-07-01T12:00:00.000Z"),
    });
    const unfolded = unfoldIcs(ics);

    expect(unfolded.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(unfolded.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20270802");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20270811");
    expect(unfolded).toContain("SUMMARY:Muayene penceresi · K plakası");
    expect(unfolded).toContain("SEQUENCE:1");
    expect(unfolded).toContain("TRANSP:TRANSPARENT");

    // 09:00 Europe/Nicosia (yaz saati UTC+3) = 06:00 UTC
    expect(unfolded).toContain("TRIGGER;VALUE=DATE-TIME:20270719T060000Z");
    expect(unfolded).toContain("TRIGGER;VALUE=DATE-TIME:20270802T060000Z");
    expect(unfolded).toContain("TRIGGER;VALUE=DATE-TIME:20270807T060000Z");
    expect(unfolded.match(/BEGIN:VALARM/g)).toHaveLength(3);
  });

  it("penceresi açıkken geçmiş alarmları dahil etmez", () => {
    const ics = buildCalendarIcs(baseInput, {
      now: new Date("2027-08-03T12:00:00.000Z"),
    });
    const unfolded = unfoldIcs(ics);

    expect(unfolded.match(/BEGIN:VALARM/g)).toHaveLength(1);
    expect(unfolded).toContain("TRIGGER;VALUE=DATE-TIME:20270807T060000Z");
    expect(unfolded).not.toContain("TRIGGER;VALUE=DATE-TIME:20270802T060000Z");
  });

  it("tek günlük pencerede de bitiş tarihini bir gün sonraya yazar", () => {
    const ics = unfoldIcs(
      buildCalendarIcs(
        { ...baseInput, startDate: "2027-08-02", endDate: "2027-08-02" },
        { now: new Date("2027-07-01T12:00:00.000Z") },
      ),
    );
    expect(ics).toContain("DTSTART;VALUE=DATE:20270802");
    expect(ics).toContain("DTEND;VALUE=DATE:20270803");
  });

  it("özel karakterleri kaçırır ve satırları 75 oktette katlar", () => {
    const ics = buildCalendarIcs(
      {
        ...baseInput,
        noticeTitle: 'Duyuru; "özel", sürüm',
        sourceName: "Bakanlık, Müdürlük",
      },
      { now: new Date("2027-07-01T12:00:00.000Z") },
    );
    const encoder = new TextEncoder();

    expect(ics.replaceAll("\r\n", "")).not.toContain("\n");
    for (const line of ics.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }

    const unfolded = unfoldIcs(ics);
    expect(unfolded).toContain("Duyuru\\; \"özel\"\\, sürüm");
    expect(unfolded).toContain("Bakanlık\\, Müdürlük");
    expect(unfolded).toContain("Dönem: 2026 – 2027\\nKaynak:");
  });
});
