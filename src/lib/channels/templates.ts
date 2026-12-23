import { diffDays, formatLongDate, formatWindow } from "@/lib/domain/dates";
import type { EmailMessage } from "./types";

export type ReminderKind =
  | "announce"
  | "start-14"
  | "open"
  | "last-days"
  | "removed";

export interface EmailLinks {
  manageUrl: string;
  unsubscribeUrl: string;
  unsubscribeOneClickUrl: string;
}

export interface WelcomeWindow {
  phase: "upcoming" | "open" | "passed";
  startDate: string;
  endDate: string;
  periodLabel: string;
  sourcePdfUrl: string;
}

export interface ReminderTemplateInput {
  kind: ReminderKind;
  prefix: string;
  periodLabel: string;
  windowStart: string;
  windowEnd: string;
  isRevisionUpdate: boolean;
  today: string;
  sourceName: string;
  sourcePdfUrl: string;
  links: EmailLinks;
}

export function formatPeriodLabel(periodKey: string): string {
  return periodKey.replace("-", " – ");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

interface ShellInput {
  preheader: string;
  eyebrow: string;
  heading: string;
  intro: string;
  windowLabel?: string;
  windowHint?: string;
  note?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote: string;
  links?: EmailLinks;
}

function renderEmailShell(input: ShellInput): string {
  const windowBlock = input.windowLabel
    ? `
      <tr>
        <td style="padding:0 32px 8px 32px;">
          <div style="border:1px solid #e3d9c8;background:#fbf7ef;border-radius:16px;padding:22px 24px;">
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#8a6a4a;margin-bottom:8px;">Muayene pencereniz</div>
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;color:#14231f;">${escapeHtml(input.windowLabel)}</div>
            ${input.windowHint ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#4c5a55;margin-top:10px;">${escapeHtml(input.windowHint)}</div>` : ""}
          </div>
        </td>
      </tr>`
    : "";

  const ctaBlock =
    input.ctaUrl && input.ctaLabel
      ? `
      <tr>
        <td style="padding:8px 32px 6px 32px;">
          <a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;background:#c85a2a;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-weight:700;font-size:15px;padding:14px 22px;border-radius:12px;">${escapeHtml(input.ctaLabel)}</a>
        </td>
      </tr>`
      : "";

  const noteBlock = input.note
    ? `
      <tr>
        <td style="padding:12px 32px 0 32px;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.65;color:#5f6b65;">${input.note}</p>
        </td>
      </tr>`
    : "";

  const linksBlock = input.links
    ? `
      <p style="margin:0 0 6px 0;">
        <a href="${escapeHtml(input.links.manageUrl)}" style="color:#1f5f57;text-decoration:underline;">Aboneliklerimi yönet</a>
        &nbsp;·&nbsp;
        <a href="${escapeHtml(input.links.unsubscribeUrl)}" style="color:#1f5f57;text-decoration:underline;">Tüm hatırlatmalardan çık</a>
      </p>`
    : "";

  return `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Muayene Hatırlatıcı</title>
  </head>
  <body style="margin:0;padding:0;background:#f4eee3;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4eee3;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffdf8;border:1px solid #e3d9c8;border-radius:22px;overflow:hidden;">
            <tr>
              <td style="padding:26px 32px 18px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.6px;color:#14231f;">Muayene Hatırlatıcı</td>
                    <td align="right" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#8a6a4a;">KKTC · Özel araçlar</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:6px 32px 14px 32px;">
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#c85a2a;font-weight:700;margin-bottom:10px;">${escapeHtml(input.eyebrow)}</div>
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:34px;line-height:1.15;color:#14231f;">${escapeHtml(input.heading)}</h1>
                <p style="margin:14px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.65;color:#3e4c47;">${escapeHtml(input.intro)}</p>
              </td>
            </tr>
            ${windowBlock}
            ${ctaBlock}
            ${noteBlock}
            <tr>
              <td style="padding:26px 32px 0 32px;">
                <div style="height:1px;background:#e9e0d2;line-height:1px;font-size:0;">&nbsp;</div>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 28px 32px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.65;color:#6f7b75;">
                ${linksBlock}
                <p style="margin:0;">${escapeHtml(input.footerNote)}</p>
                <p style="margin:8px 0 0 0;">Muayene Hatırlatıcı bağımsız bir bilgilendirme aracıdır; resmî kurum değildir. Bağlayıcı olan, Bayındırlık ve Ulaştırma Bakanlığı’nın yayımladığı duyurudur.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildVerifyEmail(input: {
  prefix: string;
  verifyUrl: string;
}): EmailMessage {
  const subject = "E-posta adresinizi doğrulayın · Muayene Hatırlatıcı";
  const intro = `${input.prefix} plakalı özel aracınız için hatırlatma aboneliğinizi başlatmak üzeresiniz. Aşağıdaki butona tıklayarak e-posta adresinizi doğrulayın.`;
  const note =
    "Bağlantı 48 saat geçerlidir. Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; siz onaylamadan hiçbir hatırlatma gönderilmez.";
  const footerNote =
    "Bu e-posta, Muayene Hatırlatıcı’ya kayıt isteğiniz üzerine gönderildi.";

  const html = renderEmailShell({
    preheader: `${input.prefix} plakalı aracınız için aboneliğinizi doğrulayın.`,
    eyebrow: "Son bir adım",
    heading: "E-postanızı doğrulayın",
    intro,
    ctaLabel: "Aboneliğimi doğrula",
    ctaUrl: input.verifyUrl,
    note,
    footerNote,
  });

  const text = [
    "Muayene Hatırlatıcı",
    "",
    intro,
    "",
    `Doğrulama bağlantısı: ${input.verifyUrl}`,
    "",
    note,
    "",
    footerNote,
  ].join("\n");

  return { to: "", subject, html, text };
}

export function buildWelcomeEmail(input: {
  prefix: string;
  window: WelcomeWindow | null;
  links: EmailLinks;
}): EmailMessage {
  const { prefix, window, links } = input;
  const subject = window
    ? `${prefix} plakalı aracınız için hatırlatma aboneliğiniz aktif`
    : `${prefix} plakalı aracınız için izleme aboneliğiniz aktif`;

  let intro: string;
  let windowLabel: string | undefined;
  let windowHint: string | undefined;
  let note: string;

  if (!window) {
    intro = `${prefix} plakalı özel aracınız için hatırlatma aboneliğiniz aktif. Bu önek şu an yayımlanmış özel araç listelerinde yok. Yeni bir duyuru yayımlandığında plakanızı kontrol edip size haber vereceğiz.`;
    note =
      "Resmî duyurular yayımlandıkça tüm aktif abonelikler yeniden kontrol edilir. Tarih çıktığında ayrıca hatırlatma alırsınız.";
  } else {
    windowLabel = formatWindow(window.startDate, window.endDate);
    if (window.phase === "open") {
      intro = `${prefix} plakalı özel aracınız için hatırlatma aboneliğiniz aktif. ${window.periodLabel} duyurusundaki muayene pencereniz şu anda açık.`;
      windowHint = `Son gün: ${formatLongDate(window.endDate)}`;
      note =
        "Muayene penceresi açıkken son gün yaklaştığında ayrıca kısa bir hatırlatma göndereceğiz.";
    } else if (window.phase === "passed") {
      intro = `${prefix} plakalı özel aracınız için izleme aboneliğiniz aktif. Bu önek için yayımlanmış son pencere geçmiş görünüyor; bundan sonraki duyuruları izleyeceğiz.`;
      windowLabel = formatWindow(window.startDate, window.endDate);
      windowHint = "Bu pencere geçmişte kaldı; yeni duyuru yayımlandığında tekrar kontrol edilecek.";
      note =
        "Muayenenizi yaptırdıysanız yapmanız gereken bir şey yok. Yeni duyuruda plakanız çıkarsa haber vereceğiz.";
    } else {
      intro = `${prefix} plakalı özel aracınız için hatırlatma aboneliğiniz aktif. ${window.periodLabel} duyurusuna göre muayene pencereniz aşağıda.`;
      windowHint =
        "Pencere başlamadan 14 gün önce, başladığı gün ve bitmeden 3 gün önce hatırlatma alacaksınız.";
      note =
        "Ayrıca her yeni resmî duyuruda plakanız yeniden kontrol edilir. Tarihlerde değişiklik olursa bilgilendirilirsiniz.";
    }
  }

  const html = renderEmailShell({
    preheader: subject,
    eyebrow: "Abonelik aktif",
    heading: "Artık biz hatırlatacağız",
    intro,
    windowLabel,
    windowHint,
    note,
    ctaLabel: window ? "Resmî duyuruyu görüntüle" : "Muayene takvimine göz at",
    ctaUrl: window ? window.sourcePdfUrl : links.manageUrl,
    footerNote:
      "Bu e-posta, aboneliğinizi doğruladığınız için gönderildi.",
    links,
  });

  const text = [
    "Muayene Hatırlatıcı",
    "",
    intro,
    windowLabel ? `Muayene pencereniz: ${windowLabel}` : "",
    windowHint ? windowHint : "",
    "",
    note,
    "",
    `Aboneliklerimi yönet: ${links.manageUrl}`,
    `Tüm hatırlatmalardan çık: ${links.unsubscribeUrl}`,
    "",
    "Muayene Hatırlatıcı bağımsız bir bilgilendirme aracıdır; resmî kurum değildir.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    to: "",
    subject,
    html,
    text,
    unsubscribeUrl: links.unsubscribeUrl,
    unsubscribeOneClickUrl: links.unsubscribeOneClickUrl,
  };
}

export function buildReminderEmail(input: ReminderTemplateInput): EmailMessage {
  const windowLabel: string | undefined =
    input.kind === "removed"
      ? undefined
      : formatWindow(input.windowStart, input.windowEnd);
  const endLabel = formatLongDate(input.windowEnd);
  const daysLeft = diffDays(input.today, input.windowEnd);

  let subject: string;
  let eyebrow: string;
  let heading: string;
  let intro: string;
  let windowHint: string;
  let note: string;

  switch (input.kind) {
    case "announce":
      if (input.isRevisionUpdate) {
        subject = `${input.prefix} plakalı aracınızın muayene takvimi güncellendi`;
        eyebrow = "Takvim güncellendi";
        heading = "Muayene tarihiniz güncellendi";
        intro = `${input.periodLabel} duyurusunun güncel sürümüne göre ${input.prefix} plakalı özel aracınızın muayene penceresi aşağıdaki gibi.`;
      } else {
        subject = `${input.prefix} plakalı aracınız için muayene tarihi açıklandı`;
        eyebrow = "Yeni duyuru";
        heading = "Muayene tarihiniz açıklandı";
        intro = `${input.prefix} plakalı özel aracınız, ${input.periodLabel} Yılı Motorlu Araçlar Muayenesi duyurusunda yer alıyor.`;
      }
      windowHint = "Pencere yaklaşırken ayrıca hatırlatma alacaksınız.";
      note =
        "Muayene saatleri mesai başlangıcında başlar, mesai bitiminden yarım saat önce sona erer. Güncel belge listesi için resmî duyuruyu inceleyin.";
      break;
    case "start-14":
      subject = `${input.prefix} plakalı aracınızın muayene penceresine 14 gün kaldı`;
      eyebrow = "14 gün kaldı";
      heading = "Muayene pencereniz yaklaşıyor";
      intro = `${input.prefix} plakalı özel aracınızın muayene penceresi ${formatLongDate(input.windowStart)} tarihinde başlıyor. Şimdiden hazırlık yapabilirsiniz.`;
      windowHint = `Pencere ${endLabel} tarihine kadar açık olacak.`;
      note =
        "Muayenede istenen belgeler ve ödeme için resmî duyurudaki güncel bilgileri esas alın.";
      break;
    case "open":
      subject = `${input.prefix} plakalı aracınızın muayene penceresi açıldı`;
      eyebrow = "Pencere açıldı";
      heading = "Muayene pencereniz başladı";
      intro = `${input.prefix} plakalı özel aracınız için muayene penceresi bugün başladı. ${endLabel} tarihine kadar geçerli.`;
      windowHint = "Yoğunluk yaşanmaması için erkenden gitmeniz önerilir.";
      note =
        "Pencere bitmeden 3 gün önce son bir kısa hatırlatma daha göndereceğiz.";
      break;
    case "last-days":
      subject = `Son günler: ${input.prefix} plakalı aracınızın muayene penceresi`;
      eyebrow = "Son hatırlatma";
      heading = "Muayene pencerenizin son günleri";
      intro =
        daysLeft <= 0
          ? `${input.prefix} plakalı özel aracınızın muayene penceresi bugün sona eriyor.`
          : `${input.prefix} plakalı özel aracınızın muayene penceresi için ${daysLeft} gün kaldı.`;
      windowHint = `Son gün: ${endLabel}`;
      note =
        "Muayene belgesi olmayan araçların seyrüsefer ruhsatı geçersiz sayılır. Bu hatırlatma resmî işlem yerine geçmez.";
      break;
    case "removed":
      subject = `${input.prefix} plakalı aracınız güncel duyuruda artık listelenmiyor`;
      eyebrow = "Duyuru güncellendi";
      heading = "Önekiniz güncel listede yok";
      intro = `${input.periodLabel} duyurusunun güncel sürümünde ${input.prefix} öneki yer almıyor. Önceki sürümdeki tarih artık geçerli değil.`;
      windowHint = "";
      note =
        "Yeni bir duyuru yayımlandığında plakanız yeniden kontrol edilecek. Güncel listeyi resmî duyurudan doğrulayabilirsiniz.";
      break;
  }

  const html = renderEmailShell({
    preheader: subject,
    eyebrow,
    heading,
    intro,
    windowLabel,
    windowHint,
    note,
    ctaLabel: "Resmî duyuruyu görüntüle",
    ctaUrl: input.sourcePdfUrl,
    footerNote: `${input.sourceName} tarafından yayımlanan ${input.periodLabel} duyurusuna göre, ${input.prefix} plakalı özel aracınız için ücretsiz hatırlatma aboneliğiniz kapsamında gönderildi.`,
    links: input.links,
  });

  const text = [
    "Muayene Hatırlatıcı",
    "",
    heading,
    "",
    intro,
    windowLabel ? `Muayene pencereniz: ${windowLabel}` : "",
    windowHint,
    "",
    note,
    "",
    `Resmî duyuru: ${input.sourcePdfUrl}`,
    `Aboneliklerimi yönet: ${input.links.manageUrl}`,
    `Tüm hatırlatmalardan çık: ${input.links.unsubscribeUrl}`,
    "",
    "Muayene Hatırlatıcı bağımsız bir bilgilendirme aracıdır; resmî kurum değildir. Bağlayıcı olan resmî duyurudur.",
  ].join("\n");

  return {
    to: "",
    subject,
    html,
    text,
    unsubscribeUrl: input.links.unsubscribeUrl,
    unsubscribeOneClickUrl: input.links.unsubscribeOneClickUrl,
  };
}

export function buildTelegramWelcomeText(input: {
  prefix: string;
  windowStart?: string;
  windowEnd?: string;
  phase?: "upcoming" | "open" | "passed";
  periodLabel?: string;
  manageUrl: string;
}): string {
  if (!input.windowStart || !input.windowEnd || !input.phase) {
    return [
      `Merhaba! ${input.prefix} plakalı özel aracınız için izleme aboneliğiniz aktif.`,
      "",
      "Bu önek şu an yayımlanmış özel araç listelerinde yok. Yeni bir duyuru yayımlandığında plakanızı kontrol edip size haber vereceğim.",
      "",
      `Aboneliklerini yönet: ${input.manageUrl}`,
      "Telegram aboneliğini durdurmak için /dur yazabilirsin.",
    ].join("\n");
  }

  const lines = [`Merhaba! ${input.prefix} plakalı özel aracınız için hatırlatma aboneliğiniz aktif.`];
  if (input.phase === "open") {
    lines.push(
      `${input.periodLabel} duyurusundaki muayene pencereniz şu anda açık: ${formatWindow(input.windowStart, input.windowEnd)} (son gün ${formatLongDate(input.windowEnd)}).`,
    );
  } else if (input.phase === "passed") {
    lines.push(
      `Bu önek için yayımlanmış son pencere ${formatWindow(input.windowStart, input.windowEnd)} tarihleri arasındaydı ve geçmişte kaldı. Yeni duyuruları izleyeceğim.`,
    );
  } else {
    lines.push(
      `${input.periodLabel} duyurusuna göre muayene pencereniz: ${formatWindow(input.windowStart, input.windowEnd)}.`,
      "Pencere başlamadan 14 gün önce, başladığı gün ve bitmeden 3 gün önce ayrıca hatırlatacağım.",
    );
  }
  lines.push(
    "",
    `Aboneliklerini yönet: ${input.manageUrl}`,
    "Bu kanaldaki tüm hatırlatmaları durdurmak için /dur yazabilirsin.",
  );
  return lines.join("\n");
}

export function buildTelegramReminderText(input: {
  kind: ReminderKind;
  prefix: string;
  periodLabel: string;
  windowStart: string;
  windowEnd: string;
  today: string;
  isRevisionUpdate: boolean;
  sourcePdfUrl: string;
  manageUrl: string;
}): string {
  const windowLabel = formatWindow(input.windowStart, input.windowEnd);
  const endLabel = formatLongDate(input.windowEnd);
  const daysLeft = diffDays(input.today, input.windowEnd);
  const lines: string[] = [];

  switch (input.kind) {
    case "announce":
      lines.push(
        input.isRevisionUpdate
          ? `Takvim güncellendi: ${input.prefix} plakalı özel aracınızın muayene penceresi ${windowLabel}.`
          : `Yeni duyuru: ${input.prefix} plakalı özel aracınız için muayene penceresi ${windowLabel}.`,
      );
      break;
    case "start-14":
      lines.push(
        `14 gün kaldı: ${input.prefix} plakalı aracınızın muayene penceresi ${windowLabel} (son gün ${endLabel}).`,
      );
      break;
    case "open":
      lines.push(
        `Pencere açıldı: ${input.prefix} plakalı aracınızın muayene penceresi ${windowLabel} tarihleri arasında geçerli.`,
      );
      break;
    case "last-days":
      lines.push(
        daysLeft <= 0
          ? `Son gün: ${input.prefix} plakalı aracınızın muayene penceresi bugün sona eriyor.`
          : `Son günler: ${input.prefix} plakalı aracınızın muayene penceresi için ${daysLeft} gün kaldı (son gün ${endLabel}).`,
      );
      break;
    case "removed":
      lines.push(
        `Duyuru güncellendi: ${input.prefix} plakalı aracınız ${input.periodLabel} duyurusunun güncel sürümünde artık listelenmiyor. Önceki sürümdeki tarih geçerli değil.`,
      );
      break;
  }

  lines.push(
    "",
    `Resmî duyuru: ${input.sourcePdfUrl}`,
    `Aboneliklerini yönet: ${input.manageUrl}`,
    "Bu kanaldaki tüm hatırlatmaları durdurmak için /dur yazabilirsin.",
  );
  return lines.join("\n");
}
