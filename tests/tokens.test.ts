import { describe, expect, it } from "vitest";
import {
  createAdminToken,
  createManageToken,
  createOpaqueToken,
  createUnsubscribeToken,
  createVerifyToken,
  hashOpaqueToken,
  signToken,
  verifyAdminToken,
  verifyToken,
} from "@/lib/security/tokens";

describe("imzalı belirteçler", () => {
  it("doğrulama belirtecini yalnızca doğru amaçla kabul eder", () => {
    const token = createVerifyToken(42);
    expect(verifyToken(token, "verify")).toMatchObject({ cid: 42, purpose: "verify" });
    expect(verifyToken(token, "manage")).toBeNull();
    expect(verifyToken(token, "unsubscribe")).toBeNull();
    expect(verifyToken(createManageToken(42), "manage")).toMatchObject({ cid: 42 });
    expect(verifyToken(createUnsubscribeToken(42), "unsubscribe")).toMatchObject({
      cid: 42,
    });
  });

  it("kurcalanmış veya bozuk belirteçleri reddeder", () => {
    const token = createVerifyToken(7);
    const [payload, signature] = token.split(".");
    expect(verifyToken(`${payload}.x${signature}`, "verify")).toBeNull();
    expect(verifyToken(`${payload}x.${signature}`, "verify")).toBeNull();
    expect(verifyToken("imzasiz", "verify")).toBeNull();
    expect(verifyToken("", "verify")).toBeNull();
    expect(verifyToken(undefined, "verify")).toBeNull();
  });

  it("süresi dolmuş belirteci reddeder", () => {
    const token = signToken({ cid: 1, purpose: "verify" }, -10);
    expect(verifyToken(token, "verify")).toBeNull();
  });

  it("admin belirtecini e-postayla eşleştirerek doğrular", () => {
    const token = createAdminToken("admin@example.com");
    expect(verifyAdminToken(token, "admin@example.com")).toBe(true);
    expect(verifyAdminToken(token, "baskasi@example.com")).toBe(false);
    expect(verifyAdminToken(`${token}x`, "admin@example.com")).toBe(false);
    expect(verifyAdminToken(createManageToken(1), "admin@example.com")).toBe(false);
  });

  it("opak belirteçleri rastgele üretir ve hash'ler", () => {
    const a = createOpaqueToken(24);
    const b = createOpaqueToken(24);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(hashOpaqueToken(a)).toHaveLength(64);
    expect(hashOpaqueToken(a)).not.toBe(a);
  });
});
