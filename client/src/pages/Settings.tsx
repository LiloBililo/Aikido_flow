import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PasswordCard } from "@/components/PasswordCard";
import { ProfileCard } from "@/components/ProfileCard";
import { useToast } from "@/hooks/use-toast";
import { localizedFetch } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isLocale } from "@shared/locale";
import type { PublicUser } from "@shared/schema";

export default function Settings() {
  const { locale, setLocale, t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const handleLanguageChange = async (value: string) => {
    if (!isLocale(value) || value === locale || isSaving) return;

    setIsSaving(true);
    try {
      const response = await localizedFetch("/api/auth/language", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: value }),
        credentials: "include",
      });

      if (!response.ok) {
        const error: unknown = await response.json().catch(() => null);
        const message = typeof error === "object" && error !== null && "message" in error
          ? String(error.message)
          : t("settings.languageSaveFailed");
        throw new Error(message);
      }

      const result: unknown = await response.json();
      const savedLocale = typeof result === "object" && result !== null && "locale" in result
        ? result.locale
        : undefined;
      if (!isLocale(savedLocale)) {
        throw new Error(t("settings.languageSaveFailed"));
      }

      setLocale(savedLocale);
      queryClient.setQueryData<PublicUser | null>(["/api/auth/user"], current =>
        current ? { ...current, preferredLocale: savedLocale } : current,
      );
      toast({
        title: t("settings.languageSaved"),
        description: t("settings.languageSavedDescription"),
      });
    } catch (error) {
      const description = error instanceof TypeError
        ? t("error.network")
        : error instanceof Error ? error.message : t("settings.languageSaveFailed");
      toast({
        title: t("common.error"),
        description,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-primary">{t("settings.title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("settings.subtitle")}</p>
      </div>

      <ProfileCard />

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.language")}</CardTitle>
          <CardDescription>{t("settings.languageHelp")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="account-language">{t("settings.language")}</Label>
          <Select value={locale} onValueChange={handleLanguageChange} disabled={isSaving}>
            <SelectTrigger id="account-language" aria-label={t("settings.language")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pt">{t("language.portuguese")}</SelectItem>
              <SelectItem value="en">{t("language.english")}</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <PasswordCard />
    </div>
  );
}
