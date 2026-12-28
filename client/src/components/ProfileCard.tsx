import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth } from "@/hooks/use-auth";
import { useGravatarEditor } from "@/hooks/use-gravatar-editor";
import { useToast } from "@/hooks/use-toast";
import { sendJson } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import type { PublicUser } from "@shared/schema";

export function ProfileCard() {
  const { user } = useAuth();
  const { t, locale } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "/api/auth/avatar");
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);

  useEffect(() => {
    if (user?.avatarUrl) setAvatarUrl(user.avatarUrl);
  }, [user?.avatarUrl]);

  const updateAvatarUrl = (url: string) => {
    setAvatarUrl(url);
    queryClient.setQueryData<PublicUser | null>(["/api/auth/user"], current =>
      current ? { ...current, avatarUrl: url } : current,
    );
  };

  const saveAvatar = async (file: Blob) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({
        title: t("common.error"),
        description: t("settings.avatarInvalidType"),
        variant: "destructive",
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: t("common.error"),
        description: t("settings.avatarTooLarge"),
        variant: "destructive",
      });
      return;
    }

    setIsSavingAvatar(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const chunks: string[] = [];
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        const end = Math.min(offset + 0x8000, bytes.length);
        let chunk = "";
        for (let index = offset; index < end; index += 1) {
          chunk += String.fromCharCode(bytes[index]);
        }
        chunks.push(chunk);
      }
      const result = await sendJson(
        "PUT",
        "/api/auth/avatar",
        { imageBase64: btoa(chunks.join("")), mimeType: file.type },
        t("settings.avatarUpload"),
      );
      if (
        typeof result !== "object" ||
        result === null ||
        !("avatarUrl" in result) ||
        typeof result.avatarUrl !== "string"
      ) {
        throw new Error(t("settings.avatarUpload"));
      }
      updateAvatarUrl(result.avatarUrl);
      toast({
        title: t("settings.avatarSaved"),
        description: t("settings.avatarSavedDescription"),
      });
    } catch (error) {
      toast({
        title: t("common.error"),
        description: error instanceof Error ? error.message : t("settings.avatarUpload"),
        variant: "destructive",
      });
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) await saveAvatar(file);
  };

  const openGravatarEditor = useGravatarEditor({
    email: user?.email ?? "",
    gravatarUrl: user?.gravatarUrl ?? "",
    locale,
    onImage: saveAvatar,
    onUnavailable: () => toast({
      title: t("common.error"),
      description: t("settings.gravatarUnavailable"),
      variant: "destructive",
    }),
  });

  const handleGravatarOpen = () => {
    if (openGravatarEditor()) return;
    toast({
      title: t("common.error"),
      description: t("settings.gravatarBlocked"),
      variant: "destructive",
    });
  };

  const handleAvatarRemove = async () => {
    setIsSavingAvatar(true);
    try {
      const result = await sendJson(
        "DELETE",
        "/api/auth/avatar",
        {},
        t("settings.avatarRemove"),
      );
      if (
        typeof result !== "object" ||
        result === null ||
        !("avatarUrl" in result) ||
        typeof result.avatarUrl !== "string"
      ) {
        throw new Error(t("settings.avatarRemove"));
      }
      updateAvatarUrl(result.avatarUrl);
      toast({
        title: t("settings.avatarRemoved"),
        description: t("settings.avatarRemovedDescription"),
      });
    } catch (error) {
      toast({
        title: t("common.error"),
        description: error instanceof Error ? error.message : t("settings.avatarRemove"),
        variant: "destructive",
      });
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const saved = await sendJson(
        "PATCH",
        "/api/auth/profile",
        { firstName, lastName },
        t("error.generic"),
      ) as Pick<PublicUser, "firstName" | "lastName">;
      setFirstName(saved.firstName ?? "");
      setLastName(saved.lastName ?? "");
      queryClient.setQueryData<PublicUser | null>(["/api/auth/user"], current =>
        current ? { ...current, firstName: saved.firstName, lastName: saved.lastName } : current,
      );
      toast({
        title: t("settings.profileSaved"),
        description: t("settings.profileSavedDescription"),
      });
    } catch (error) {
      toast({
        title: t("common.error"),
        description: error instanceof Error ? error.message : t("error.generic"),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.profile")}</CardTitle>
        <CardDescription>{t("settings.profileHelp")}</CardDescription>
      </CardHeader>
      <CardContent>
        {user && (
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <UserAvatar
              user={{ ...user, avatarUrl }}
              className="h-20 w-20 border border-primary/20"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium">{t("settings.avatar")}</p>
              <p className="text-sm text-muted-foreground">{t("settings.avatarHelp")}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  aria-label={t("settings.avatarUpload")}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSavingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {isSavingAvatar ? t("settings.avatarUploading") : t("settings.avatarUpload")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSavingAvatar}
                  onClick={handleGravatarOpen}
                >
                  <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t("settings.gravatarCreate")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSavingAvatar}
                  onClick={handleAvatarRemove}
                >
                  {t("settings.avatarRemove")}
                </Button>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">{t("settings.gravatarHelp")}</p>
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-first-name">{t("auth.firstName")}</Label>
              <Input
                id="profile-first-name"
                autoComplete="given-name"
                maxLength={80}
                value={firstName}
                onChange={event => setFirstName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-last-name">{t("auth.lastName")}</Label>
              <Input
                id="profile-last-name"
                autoComplete="family-name"
                maxLength={80}
                value={lastName}
                onChange={event => setLastName(event.target.value)}
              />
            </div>
          </div>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? t("settings.saving") : t("common.save")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
