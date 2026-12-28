import { useCallback, useEffect, useRef } from "react";

const GRAVATAR_ORIGIN = /^https:\/\/([a-z-]+\.)?gravatar\.com$/;
const RETRY_DELAY = 1500;
const CONFIRMED_ATTEMPTS = 6;
const RETURN_ATTEMPTS = 2;

type GravatarImage = { blob: Blob; bytes: Uint8Array };

type Options = {
  email: string;
  gravatarUrl: string;
  locale: "pt" | "en";
  /** Called with the picture as soon as it is available on Gravatar. */
  onImage: (image: Blob) => Promise<void>;
  /** Called when Gravatar reports a change but no picture can be loaded. */
  onUnavailable: () => void;
};

/** Loads the current Gravatar, or null when the e-mail has none. */
async function loadGravatar(gravatarUrl: string): Promise<GravatarImage | null> {
  const url = new URL(gravatarUrl);
  url.searchParams.set("s", "400");
  url.searchParams.set("d", "404");
  url.searchParams.set("t", String(Date.now()));
  const response = await fetch(url, { cache: "no-store", credentials: "omit" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Gravatar responded with ${response.status}`);
  const blob = await response.blob();
  return { blob, bytes: new Uint8Array(await blob.arrayBuffer()) };
}

function isSameImage(a: GravatarImage | null, b: GravatarImage | null) {
  if (!a || !b) return a === b;
  return a.bytes.length === b.bytes.length && a.bytes.every((byte, index) => byte === b.bytes[index]);
}

/**
 * Opens Gravatar's avatar editor in a popup and delivers the picture when the user finishes.
 * Gravatar announces the change with postMessage. If that message is lost (for example, during
 * its login), the picture is compared again when the user returns to this window.
 */
export function useGravatarEditor(options: Options) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  /** Returns false when the browser blocks the popup. */
  return useCallback((): boolean => {
    stopRef.current?.();

    const { email, gravatarUrl, locale } = optionsRef.current;
    const name = `GravatarQuickEditor_${Date.now()}`;
    const params = new URLSearchParams({ email, scope: "avatars", is_quick_editor: "true" });
    const host = locale === "pt" ? "br.gravatar.com" : "gravatar.com";
    const left = window.screenLeft + (window.outerWidth - 400) / 2;
    const top = window.screenTop + (window.outerHeight - 720) / 2;
    const popup = window.open(
      `https://${host}/profile?${params}`,
      name,
      `popup,width=400,height=720,left=${left},top=${top}`,
    );
    if (!popup) return false;

    let stopped = false;
    // undefined: the picture from before the edit is unknown, so changes cannot be detected.
    let previous: GravatarImage | null | undefined;
    let queue: Promise<void> = loadGravatar(gravatarUrl).then(
      image => { previous = image; },
      () => undefined,
    );

    const check = async (confirmed: boolean) => {
      if (!confirmed && previous === undefined) return;
      const attempts = confirmed ? CONFIRMED_ATTEMPTS : RETURN_ATTEMPTS;
      let image: GravatarImage | null = null;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        if (attempt > 0 || confirmed) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        }
        if (stopped) return;
        image = await loadGravatar(gravatarUrl).catch(() => null);
        if (stopped) return;
        if (image && !isSameImage(image, previous ?? null)) break;
      }
      if (!image) {
        if (confirmed) optionsRef.current.onUnavailable();
        return;
      }
      if (!confirmed && isSameImage(image, previous ?? null)) return;
      previous = image;
      await optionsRef.current.onImage(image.blob);
    };
    const enqueue = (confirmed: boolean) => {
      queue = queue.then(() => check(confirmed)).catch(() => undefined);
    };

    const handleMessage = (event: MessageEvent) => {
      if (!GRAVATAR_ORIGIN.test(event.origin)) return;
      if (event.data?.name === name && event.data.type === "avatar_updated") enqueue(true);
    };
    const handleReturn = () => enqueue(false);

    window.addEventListener("message", handleMessage);
    window.addEventListener("focus", handleReturn);
    stopRef.current = () => {
      stopped = true;
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("focus", handleReturn);
    };
    return true;
  }, []);
}
