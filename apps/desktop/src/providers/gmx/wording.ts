import type { ProviderWording } from "#providers/wording-types.ts";

export const gmxWording: ProviderWording = {
  en: {
    steps: [
      "In GMX mail settings, open POP3 & IMAP and turn on access.",
      "Use your password, or an app password with two-factor sign-in.",
    ],
  },
  fr: {
    steps: [
      "Dans les réglages de GMX, ouvrez POP3 & IMAP et activez l’accès.",
      "Utilisez votre mot de passe, ou un mot de passe d’application avec la double authentification.",
    ],
  },
  ja: {
    steps: [
      "GMXのメール設定で「POP3 & IMAP」を開き、アクセスを有効にします。",
      "通常のパスワードを使います。2段階認証の場合はアプリ用パスワードを使います。",
    ],
  },
};
