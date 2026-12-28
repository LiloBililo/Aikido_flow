import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { NewPasswordFields } from "@/components/NewPasswordFields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { sendJson } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export default function ResetPassword() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token"));
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirmation) return;

    setIsSaving(true);
    try {
      await sendJson(
        "POST",
        "/api/auth/reset-password",
        { token, newPassword: password },
        t("error.generic"),
      );
      queryClient.clear();
      toast({
        title: t("auth.reset.success"),
        description: t("auth.reset.successDescription"),
      });
      setLocation("/login", { replace: true });
    } catch (error) {
      toast({
        title: t("common.error"),
        description: error instanceof Error ? error.message : t("error.generic"),
        variant: "destructive",
      });
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("auth.reset.title")}</CardTitle>
          <CardDescription>
            {t(token ? "auth.reset.subtitle" : "auth.reset.missingLink")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {token && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <NewPasswordFields
                password={password}
                confirmation={confirmation}
                onPasswordChange={setPassword}
                onConfirmationChange={setConfirmation}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={isSaving || password !== confirmation}
              >
                {isSaving ? t("settings.saving") : t("auth.changePassword")}
              </Button>
            </form>
          )}
          <div className="mt-4 text-center text-sm">
            <Link href="/forgot-password" className="font-medium text-primary hover:underline">
              {t("auth.reset.requestNew")}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
