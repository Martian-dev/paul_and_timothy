type GoogleSheetsApiClientOptions = {
  clientEmail: string;
  privateKey: string;
  timeoutMs?: number;
};

type AccessTokenCache = {
  token: string;
  expiresAt: number;
};

function bytesToBase64Url(value: Uint8Array) {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function textToBase64Url(value: string) {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

function privateKeyBytes(privateKey: string) {
  const encoded = privateKey
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "")
    .trim();
  const binary = atob(encoded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function createGoogleSheetsApiClient({
  clientEmail,
  privateKey,
  timeoutMs = 8_000,
}: GoogleSheetsApiClientOptions) {
  let accessTokenCache: AccessTokenCache | undefined;
  const signingKey = globalThis.crypto.subtle.importKey(
    "pkcs8",
    privateKeyBytes(privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  async function getAccessToken() {
    if (accessTokenCache && accessTokenCache.expiresAt > Date.now() + 60_000) {
      return accessTokenCache.token;
    }

    const now = Math.floor(Date.now() / 1000);
    const header = textToBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = textToBase64Url(
      JSON.stringify({
        iss: clientEmail,
        scope: "https://www.googleapis.com/auth/spreadsheets",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      }),
    );
    const unsignedToken = `${header}.${claims}`;
    const signature = await globalThis.crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      await signingKey,
      new TextEncoder().encode(unsignedToken),
    );
    const assertion = `${unsignedToken}.${bytesToBase64Url(new Uint8Array(signature))}`;

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });
    if (!response.ok) throw new Error(`GOOGLE_OAUTH_FAILED_${response.status}`);
    const payload = (await response.json()) as { access_token?: string; expires_in?: number };
    if (!payload.access_token) throw new Error("GOOGLE_OAUTH_TOKEN_MISSING");

    accessTokenCache = {
      token: payload.access_token,
      expiresAt: Date.now() + Math.max(60, payload.expires_in ?? 3600) * 1000,
    };
    return payload.access_token;
  }

  return {
    async request<T>(path: string, init: RequestInit = {}) {
      const accessToken = await getAccessToken();
      const response = await fetch(`https://sheets.googleapis.com/v4/${path}`, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(timeoutMs),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          ...(init.headers ?? {}),
        },
      });
      if (!response.ok) throw new Error(`GOOGLE_SHEETS_REQUEST_FAILED_${response.status}`);
      return (await response.json()) as T;
    },
  };
}
