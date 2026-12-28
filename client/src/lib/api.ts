import { getApiLocale } from "./i18n";

export function localizedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Accept-Language", getApiLocale());
  return fetch(input, { ...init, headers }).catch(() => {
    const message = getApiLocale() === "pt"
      ? "Não foi possível conectar. Verifique sua internet e tente novamente."
      : "Unable to connect. Check your internet connection and try again.";
    throw new Error(message);
  });
}

/** Sends JSON and throws an Error with the server's localized message if the request fails. */
export async function sendJson(
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  url: string,
  body: unknown,
  fallbackMessage: string,
): Promise<unknown> {
  const response = await localizedFetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const hasMessage = typeof result === "object" && result !== null && "message" in result;
    throw new Error(hasMessage ? String(result.message) : fallbackMessage);
  }
  return result;
}
