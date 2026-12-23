import { isValidIsoDate } from "./dates";
import { normalizePlateInput } from "./plate";

export interface ParsedWindow {
  startDate: string;
  endDate: string;
  prefixes: string[];
}

export interface ParsedNoticeText {
  windows: ParsedWindow[];
  errors: string[];
}

const DATE_TOKEN = "(?:\\d{1,2}[./]\\d{1,2}[./]\\d{4}|\\d{4}-\\d{2}-\\d{2})";
const RANGE_RE = new RegExp(
  `^(${DATE_TOKEN})\\s*[-–—]\\s*(${DATE_TOKEN})(?:\\s+(.*))?$`,
);

/** "02/08/2027", "2.8.2027" veya "2027-08-02" -> "2027-08-02" */
export function parseDateToken(token: string): string | null {
  const value = token.trim();
  if (isValidIsoDate(value)) return value;

  const match = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(value);
  if (!match) return null;
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const iso = `${match[3]}-${month}-${day}`;
  return isValidIsoDate(iso) ? iso : null;
}

export function formatDateToken(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

/**
 * Yönetim panelindeki pencere metnini ayrıştırır.
 *
 * Biçim:
 *   02/08/2027 - 10/08/2027
 *   K L M N P R S
 *
 *   # yorum satırı
 *   11/08/2027 - 19/08/2027
 *   DM DN DP
 *
 * Tarih aralığı satırının sonuna önekler aynı satırda da yazılabilir.
 */
export function parseNoticeWindowsText(text: string): ParsedNoticeText {
  const windows: ParsedWindow[] = [];
  const errors: string[] = [];
  let current: ParsedWindow | null = null;

  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) return;

    const rangeMatch = RANGE_RE.exec(line);
    if (rangeMatch) {
      const startDate = parseDateToken(rangeMatch[1]);
      const endDate = parseDateToken(rangeMatch[2]);
      if (!startDate) {
        errors.push(`Satır ${lineNumber}: başlangıç tarihi geçersiz (${rangeMatch[1]}).`);
      }
      if (!endDate) {
        errors.push(`Satır ${lineNumber}: bitiş tarihi geçersiz (${rangeMatch[2]}).`);
      }
      if (startDate && endDate && startDate > endDate) {
        errors.push(`Satır ${lineNumber}: başlangıç tarihi bitişten sonra olamaz.`);
      }
      current = {
        startDate: startDate ?? "",
        endDate: endDate ?? "",
        prefixes: [],
      };
      windows.push(current);

      const rest = rangeMatch[3]?.trim();
      if (rest) addPrefixes(rest, current, lineNumber, errors);
      return;
    }

    if (!current) {
      errors.push(
        `Satır ${lineNumber}: öneklerden önce "GG/AA/YYYY - GG/AA/YYYY" biçiminde bir tarih aralığı satırı olmalı.`,
      );
      return;
    }
    addPrefixes(line, current, lineNumber, errors);
  });

  return { windows, errors };
}

function addPrefixes(
  text: string,
  window: ParsedWindow,
  lineNumber: number,
  errors: string[],
): void {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  for (const token of tokens) {
    const normalized = normalizePlateInput(token);
    if (!/^[A-Z]{1,2}$/.test(normalized)) {
      errors.push(
        `Satır ${lineNumber}: "${token}" geçerli bir plaka öneki değil (1–2 harf).`,
      );
      continue;
    }
    window.prefixes.push(normalized);
  }
}

export function formatNoticeWindowsText(windows: ParsedWindow[]): string {
  return windows
    .map(
      (window) =>
        `${formatDateToken(window.startDate)} - ${formatDateToken(window.endDate)}\n${window.prefixes.join(" ")}`,
    )
    .join("\n\n");
}
