import type { Request } from "express";
import {
  isLocale,
  SERVER_MESSAGES,
  type Locale,
  type ServerMessageKey,
} from "@shared/locale";

export function getRequestLocale(req: Request): Locale {
  const accountLocale = (req.user as { preferredLocale?: unknown } | undefined)?.preferredLocale;
  if (isLocale(accountLocale)) return accountLocale;

  const requestLocale = req.get("accept-language")?.split(",")[0]?.split("-")[0]?.trim();
  return isLocale(requestLocale) ? requestLocale : "pt";
}

export function serverMessage(req: Request, key: ServerMessageKey): string {
  return SERVER_MESSAGES[getRequestLocale(req)][key];
}
