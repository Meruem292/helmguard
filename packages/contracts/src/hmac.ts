import { createHmac, timingSafeEqual } from "node:crypto";

export const HMAC_HEADERS = {
  deviceId: "x-helmguard-device-id",
  timestamp: "x-helmguard-timestamp",
  nonce: "x-helmguard-nonce",
  signature: "x-helmguard-signature",
  internalService: "x-helmguard-internal-service",
} as const;

export const DEFAULT_MAX_SKEW_MS = 5 * 60 * 1000; // 5 minutes

export interface SignedHeaders {
  "x-helmguard-device-id": string;
  "x-helmguard-timestamp": string;
  "x-helmguard-nonce": string;
  "x-helmguard-signature": string;
}

export function buildCanonicalSigningString(params: {
  deviceId: string;
  timestamp: string;
  nonce: string;
  rawBody: string;
}): string {
  return `${params.deviceId}.${params.timestamp}.${params.nonce}.${params.rawBody}`;
}

export function computeHmacHex(secret: string, canonical: string): string {
  return createHmac("sha256", secret).update(canonical, "utf8").digest("hex");
}

export function signDevicePayload(params: {
  deviceId: string;
  secret: string;
  rawBody: string;
  timestamp?: string;
  nonce?: string;
}): SignedHeaders {
  const timestamp = params.timestamp ?? String(Date.now());
  const nonce =
    params.nonce ??
    `${timestamp}-${Math.random().toString(36).slice(2, 12)}`;
  const canonical = buildCanonicalSigningString({
    deviceId: params.deviceId,
    timestamp,
    nonce,
    rawBody: params.rawBody,
  });
  const signature = computeHmacHex(params.secret, canonical);
  return {
    "x-helmguard-device-id": params.deviceId,
    "x-helmguard-timestamp": timestamp,
    "x-helmguard-nonce": nonce,
    "x-helmguard-signature": signature,
  };
}

export interface VerifySignatureResult {
  ok: boolean;
  reason?:
    | "missing_headers"
    | "invalid_timestamp"
    | "stale_timestamp"
    | "invalid_signature";
}

export function verifyDeviceSignature(params: {
  deviceId: string | undefined;
  timestamp: string | undefined;
  nonce: string | undefined;
  signature: string | undefined;
  rawBody: string;
  secret: string;
  nowMs?: number;
  maxSkewMs?: number;
}): VerifySignatureResult {
  const { deviceId, timestamp, nonce, signature, rawBody, secret } = params;
  if (!deviceId || !timestamp || !nonce || !signature) {
    return { ok: false, reason: "missing_headers" };
  }
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || tsNum <= 0) {
    return { ok: false, reason: "invalid_timestamp" };
  }
  const nowMs = params.nowMs ?? Date.now();
  const maxSkewMs = params.maxSkewMs ?? DEFAULT_MAX_SKEW_MS;
  if (Math.abs(nowMs - tsNum) > maxSkewMs) {
    return { ok: false, reason: "stale_timestamp" };
  }

  const canonical = buildCanonicalSigningString({
    deviceId,
    timestamp,
    nonce,
    rawBody,
  });
  const expected = computeHmacHex(secret, canonical);
  const sigBuf = Buffer.from(signature.trim().toLowerCase(), "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) {
    return { ok: false, reason: "invalid_signature" };
  }
  if (!timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: "invalid_signature" };
  }
  return { ok: true };
}
