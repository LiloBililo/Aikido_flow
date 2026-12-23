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
