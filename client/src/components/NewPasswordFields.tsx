import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n";
import { PASSWORD_MIN_LENGTH } from "@shared/account";

interface NewPasswordFieldsProps {
  password: string;
  confirmation: string;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
}

export function NewPasswordFields({
  password,
  confirmation,
  onPasswordChange,
  onConfirmationChange,
}: NewPasswordFieldsProps) {
  const { t } = useTranslation();
  const isMismatch = confirmation !== "" && confirmation !== password;

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="new-password">{t("auth.newPassword")}</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          aria-describedby="new-password-hint"
          value={password}
          onChange={event => onPasswordChange(event.target.value)}
          required
        />
        <p id="new-password-hint" className="text-xs text-muted-foreground">
          {t("auth.passwordHint")}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">{t("auth.confirmPassword")}</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={isMismatch}
          aria-describedby={isMismatch ? "confirm-password-error" : undefined}
          value={confirmation}
          onChange={event => onConfirmationChange(event.target.value)}
          required
        />
        {isMismatch && (
          <p id="confirm-password-error" className="text-xs text-destructive">
            {t("auth.passwordMismatch")}
          </p>
        )}
      </div>
    </>
  );
}
