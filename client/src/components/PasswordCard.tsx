import { useState } from "react";
import { NewPasswordFields } from "@/components/NewPasswordFields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { sendJson } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export function PasswordCard() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmation) return;

    setIsSaving(true);
    try {
      await sendJson(
        "POST",
        "/api/auth/change-password",
        { currentPassword, newPassword },
        t("error.generic"),
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      toast({
        title: t("settings.passwordSaved"),
        description: t("settings.passwordSavedDescription"),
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
        <CardTitle>{t("auth.changePassword")}</CardTitle>
        <CardDescription>{t("settings.passwordHelp")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Lets password managers know which account is being updated. */}
          <input
            type="email"
            autoComplete="username"
            value={user?.email ?? ""}
            readOnly
            hidden
          />
          <div className="space-y-2">
            <Label htmlFor="current-password">{t("auth.currentPassword")}</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={event => setCurrentPassword(event.target.value)}
              required
            />
          </div>
          <NewPasswordFields
            password={newPassword}
            confirmation={confirmation}
            onPasswordChange={setNewPassword}
            onConfirmationChange={setConfirmation}
          />
          <Button type="submit" disabled={isSaving || newPassword !== confirmation}>
            {isSaving ? t("settings.saving") : t("auth.changePassword")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
