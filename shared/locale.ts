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
