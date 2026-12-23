export interface SeedNoticeWindow {
  startDate: string;
  endDate: string;
  prefixes: string[];
}

export interface SeedNotice {
  periodKey: string;
  revision: number;
  title: string;
  vehicleClass: "private";
  /**
   * Resmî PDF'teki yayım tarihi doğrulanana kadar boş bırakılır; uydurma tarih
   * gösterilmez. Yönetim panelinden düzeltilebilir.
   */
  publishedOn: string | null;
  /** Verilmezse tohumlama anı kullanılır (sisteme giriş zamanı). */
  publishedAt?: string;
  sourceName: string;
  sourceUrl: string;
  sourcePdfUrl: string;
  notes: string;
  status: "published";
  windows: SeedNoticeWindow[];
}

const p = (value: string): string[] => value.trim().split(/\s+/);

/**
 * 2026–2027 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru — D bölümü.
 * Kaynak: Bayındırlık ve Ulaştırma Bakanlığı, "MUAYENE 2026 - 2027.pdf".
 * 8 pencere, 145 önek.
 */
export const NOTICE_2026_2027: SeedNotice = {
  periodKey: "2026-2027",
  revision: 1,
  title: "2026–2027 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru",
  vehicleClass: "private",
  publishedOn: null,
  sourceName: "Bayındırlık ve Ulaştırma Bakanlığı",
  sourceUrl: "http://bub.gov.ct.tr/",
  sourcePdfUrl:
    "http://bub.gov.ct.tr/Portals/42/MUAYENE%202026%20-%202027.pdf",
  notes:
    "D bölümü: özel araçlar, motosikletler, hibrit ve elektrikli motorlular. Tarihler duyuruda yazıldığı biçimiyle aktarılmıştır.",
  status: "published",
  windows: [
    {
      startDate: "2027-08-02",
      endDate: "2027-08-10",
      prefixes: p(
        "K L M N P R S AS AT AU AV AY AZ BK BL BM BN CA CB CC CD CE CF CG CH CU CV CY CZ",
      ),
    },
    {
      startDate: "2027-08-11",
      endDate: "2027-08-19",
      prefixes: p(
        "DM DN DP DR DS DT EN EP ER ES ET EU EV FG FH FJ FK FL FM FN FP HS HT",
      ),
    },
    {
      startDate: "2027-08-20",
      endDate: "2027-08-31",
      prefixes: p(
        "HU HV HY HZ JA JB JC JD JE JF JG JH JJ JK KP KR KS KT KU KV KY KZ LA",
      ),
    },
    {
      startDate: "2027-09-01",
      endDate: "2027-09-10",
      prefixes: p(
        "LY LZ MA MB MC MD ME MF MG MH ND NE NF NG NH NJ NK NL NM",
      ),
    },
    {
      startDate: "2027-09-13",
      endDate: "2027-09-23",
      prefixes: p("PU PV PY PZ RA RB RC RD RE RF RG RH SM"),
    },
    {
      startDate: "2027-09-24",
      endDate: "2027-10-07",
      prefixes: p("SN SP SR SS ST SU SV SY SZ VP VR VS VT"),
    },
    {
      startDate: "2027-10-08",
      endDate: "2027-10-21",
      prefixes: p("VU VV VY VZ YA YB YC YD YE YF YG YH YJ"),
    },
    {
      startDate: "2027-10-22",
      endDate: "2027-11-05",
      prefixes: p("YK YL YM YN YP YR YS YT YU YV YY YZ"),
    },
  ],
};

/**
 * 2025–2026 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru — D bölümü.
 * 2026 yılına ait geçmiş pencereleri gösterebilmek için saklanır.
 * 8 pencere, 148 önek.
 */
export const NOTICE_2025_2026: SeedNotice = {
  periodKey: "2025-2026",
  revision: 1,
  title: "2025–2026 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru",
  vehicleClass: "private",
  publishedOn: null,
  sourceName: "Bayındırlık ve Ulaştırma Bakanlığı / Polis Genel Müdürlüğü",
  sourceUrl: "https://www.polis.gov.ct.tr/website/arac-muayene-listesi.html",
  sourcePdfUrl: "https://www.polis.gov.ct.tr/website/arac-muayene-listesi.html",
  notes:
    "D bölümü: özel araçlar, motosikletler, hibrit ve elektrikli motorlular. 2026 pencereleri geçmiştir; yeni duyurular ayrıca eklenir.",
  status: "published",
  windows: [
    {
      startDate: "2026-08-03",
      endDate: "2026-08-11",
      prefixes: p(
        "A B C D E F G H J AF AG AH AJ AK AL AN AP AR BF BG BH BJ BY",
      ),
    },
    {
      startDate: "2026-08-12",
      endDate: "2026-08-20",
      prefixes: p(
        "BZ CR CS CT DG DH DJ DK DL EC ED EE EF EG EH EJ EK EL EM FB FC FD FE FF GM GN GP GR GS GT GU GV GY GZ HA HB HC HD",
      ),
    },
    {
      startDate: "2026-08-21",
      endDate: "2026-09-01",
      prefixes: p(
        "HE HF HG HH HJ HK HL HM HN HP HR KD KE KF KG KH KJ KK KL KM KN LL LM LN LP LR LS LT LU LV",
      ),
    },
    {
      startDate: "2026-09-02",
      endDate: "2026-09-14",
      prefixes: p("MS MT MU MV MY MZ NA NB NC PD PE PF"),
    },
    {
      startDate: "2026-09-15",
      endDate: "2026-09-25",
      prefixes: p("PG PH PJ PK PL PM PN PP PR PS PT SA"),
    },
    {
      startDate: "2026-09-28",
      endDate: "2026-10-09",
      prefixes: p("SB SC SD SE SF SG SH SJ SK SL UM"),
    },
    {
      startDate: "2026-10-12",
      endDate: "2026-10-23",
      prefixes: p("UN UP UR US UT UU UV UY UZ VA VB"),
    },
    {
      startDate: "2026-10-26",
      endDate: "2026-11-09",
      prefixes: p("VC VD VE VF VG VH VJ VK VL VM VN"),
    },
  ],
};

export const SEED_NOTICES: SeedNotice[] = [NOTICE_2025_2026, NOTICE_2026_2027];
