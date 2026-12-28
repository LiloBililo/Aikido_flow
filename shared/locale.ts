export const SUPPORTED_LOCALES = ["pt", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export function isLocale(value: unknown): value is Locale {
  return value === "pt" || value === "en";
}

export const SERVER_MESSAGES = {
  en: {
    "auth.invalidCredentials": "Invalid email or password.",
    "auth.signupFailed": "Unable to create the account.",
    "auth.emailAlreadyExists": "An account with this email already exists.",
    "auth.logoutFailed": "Unable to sign out.",
    "auth.unauthorized": "You must sign in to continue.",
    "auth.languageUpdateFailed": "Unable to save the language preference.",
    "auth.tooManyAttempts": "Too many attempts. Please wait a while and try again.",
    "auth.profileUpdateFailed": "Unable to save your profile.",
    "auth.avatarNotFound": "No profile photo was found.",
    "auth.avatarTooLarge": "Profile photos must be no larger than 2 MB.",
    "auth.avatarUploadFailed": "Unable to save your profile photo.",
    "auth.avatarDeleteFailed": "Unable to remove your profile photo.",
    "auth.invalidNewPassword": "The new password must be at least 8 characters long and not too long.",
    "auth.wrongCurrentPassword": "The current password is incorrect.",
    "auth.passwordChangeFailed": "Unable to change the password. Please try again.",
    "auth.recoveryUnavailable": "Password recovery is unavailable at the moment.",
    "auth.recoveryRequested": "If there is an account with this email, we will send a link to it.",
    "auth.invalidResetLink": "This link is invalid or has expired. Request a new one.",
    "api.invalidInput": "Please check the information and try again.",
    "api.internalError": "Something went wrong. Please try again.",
    "movement.notFound": "Movement not found.",
    "movement.audioNotFound": "Movement audio not found.",
    "movement.audioLoadFailed": "Unable to load movement audio.",
    "movement.audioTooLarge": "Voice recordings must be no larger than 3 MB.",
    "movement.listFailed": "Unable to load movements.",
    "movement.createFailed": "Unable to create the movement.",
    "movement.updateFailed": "Unable to update the movement.",
    "movement.deleteFailed": "Unable to delete the movement.",
  },
  pt: {
    "auth.invalidCredentials": "E-mail ou senha inválidos.",
    "auth.signupFailed": "Não foi possível criar a conta.",
    "auth.emailAlreadyExists": "Já existe uma conta com este e-mail.",
    "auth.logoutFailed": "Não foi possível sair da conta.",
    "auth.unauthorized": "Entre na sua conta para continuar.",
    "auth.languageUpdateFailed": "Não foi possível salvar o idioma.",
    "auth.tooManyAttempts": "Muitas tentativas. Aguarde um pouco e tente novamente.",
    "auth.profileUpdateFailed": "Não foi possível salvar o seu perfil.",
    "auth.avatarNotFound": "Nenhuma foto de perfil foi encontrada.",
    "auth.avatarTooLarge": "A foto de perfil deve ter no máximo 2 MB.",
    "auth.avatarUploadFailed": "Não foi possível salvar a foto de perfil.",
    "auth.avatarDeleteFailed": "Não foi possível remover a foto de perfil.",
    "auth.invalidNewPassword": "A nova senha deve ter pelo menos 8 caracteres e não pode ser longa demais.",
    "auth.wrongCurrentPassword": "A senha atual está incorreta.",
    "auth.passwordChangeFailed": "Não foi possível trocar a senha. Tente novamente.",
    "auth.recoveryUnavailable": "A recuperação de senha está indisponível no momento.",
    "auth.recoveryRequested": "Se houver uma conta com este e-mail, enviaremos um link para ele.",
    "auth.invalidResetLink": "Este link é inválido ou expirou. Peça um novo.",
    "api.invalidInput": "Confira as informações e tente novamente.",
    "api.internalError": "Ocorreu um erro. Tente novamente.",
    "movement.notFound": "Movimento não encontrado.",
    "movement.audioNotFound": "Áudio do movimento não encontrado.",
    "movement.audioLoadFailed": "Não foi possível carregar o áudio do movimento.",
    "movement.audioTooLarge": "As gravações de voz devem ter no máximo 3 MB.",
    "movement.listFailed": "Não foi possível carregar os movimentos.",
    "movement.createFailed": "Não foi possível criar o movimento.",
    "movement.updateFailed": "Não foi possível atualizar o movimento.",
    "movement.deleteFailed": "Não foi possível excluir o movimento.",
  },
} satisfies Record<Locale, Record<string, string>>;

export type ServerMessageKey = keyof typeof SERVER_MESSAGES.en;
