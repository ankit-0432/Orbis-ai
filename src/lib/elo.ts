import { EloSDK } from "@elo-ads/web-sdk";

// Public browser-scoped Elo Ads identifiers (overridable via Vite env vars).
const DEFAULT_PUBLISHER_ID = "6b363441f9acbc93223d1ec7";
const DEFAULT_AD_UNIT_ID = "6b363478ee72c34ce3eb61ac";

let sdkInstance: EloSDK | null = null;
let initPromise: Promise<"ready" | "gdpr_consent_missing" | "error"> | null = null;

function readEnv(key: string): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.[key] ?? "").trim();
}

export function getEloSdk(): EloSDK | null {
  if (typeof window === "undefined") return null;
  if (sdkInstance) return sdkInstance;

  const publisherId = readEnv("VITE_ELO_PUBLISHER_ID") || DEFAULT_PUBLISHER_ID;
  const adUnitId = readEnv("VITE_ELO_AD_UNIT_ID") || DEFAULT_AD_UNIT_ID;
  if (!publisherId || !adUnitId) return null;

  sdkInstance = new EloSDK({
    publisherId,
    adUnitId,
  });
  return sdkInstance;
}

export function initEloSdk(): Promise<"ready" | "gdpr_consent_missing" | "error"> {
  if (initPromise) return initPromise;
  const sdk = getEloSdk();
  if (!sdk) return Promise.resolve("error");

  initPromise = sdk
    .init()
    .then((result) => (result.status === "ready" ? "ready" : "gdpr_consent_missing"))
    .catch(() => {
      initPromise = null;
      return "error";
    });
  return initPromise;
}

/**
 * Links ad frequency capping to the opaque internal user ID only (no email/phone PII sent).
 */
export function setEloUser(userId: string | null): void {
  const sdk = getEloSdk();
  if (!sdk) return;
  try {
    sdk.setUserIdentifier(userId && userId.trim() ? userId.trim() : null);
  } catch {
    // ignore SDK identifier validation errors
  }
}
