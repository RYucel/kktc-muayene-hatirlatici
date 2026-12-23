import crypto from "node:crypto";

export type ContactTokenPurpose = "verify" | "manage" | "unsubscribe";
type TokenPurpose = ContactTokenPurpose | "admin";

interface TokenPayload {
  cid?: number;
  sub?: string;
  purpose: TokenPurpose;
  exp?: number;
}

function getSecret(): string {
  const secret = process.env.TOKEN_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      "TOKEN_SECRET eksik veya çok kısa. En az 32 karakterlik rastgele bir değer ayarlayın.",
    );
  }
  return secret;
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

function sign(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function signToken(payload: TokenPayload, ttlSeconds?: number): string {
  const body: TokenPayload = { ...payload };
  if (ttlSeconds !== undefined) {
    body.exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  }
  const encoded = base64UrlEncode(JSON.stringify(body));
  return `${encoded}.${sign(encoded)}`;
}

export function verifyToken<T extends TokenPurpose>(
  token: string | undefined | null,
  purpose: T,
): (TokenPayload & { purpose: T }) | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  let expected: string;
  try {
    expected = sign(encoded);
  } catch {
    return null;
  }
  if (!safeEqual(signature, expected)) return null;

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (!payload || payload.purpose !== purpose) return null;
  if (payload.exp !== undefined && payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload as TokenPayload & { purpose: T };
}

export function createVerifyToken(contactId: number): string {
  return signToken({ cid: contactId, purpose: "verify" }, 48 * 60 * 60);
}

export function createManageToken(contactId: number): string {
  return signToken({ cid: contactId, purpose: "manage" }, 365 * 24 * 60 * 60);
}

export function createUnsubscribeToken(contactId: number): string {
  return signToken({ cid: contactId, purpose: "unsubscribe" });
}

export function createAdminToken(email: string): string {
  return signToken({ purpose: "admin", sub: email }, 7 * 24 * 60 * 60);
}

/** Admin token'ı e-postayla eşleştirmek için ayrı yardımcı. */
export function verifyAdminToken(
  token: string | undefined | null,
  email: string,
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  let payload: TokenPayload;
  try {
    payload = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8"),
    );
  } catch {
    return false;
  }
  if (payload.purpose !== "admin" || payload.sub !== email) return false;
  if (payload.exp !== undefined && payload.exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  try {
    if (!safeEqual(parts[1], sign(parts[0]))) return false;
  } catch {
    return false;
  }
  return true;
}

export function hashOpaqueToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createOpaqueToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("base64url");
}
