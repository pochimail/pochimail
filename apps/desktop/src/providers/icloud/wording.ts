import type { ProviderWording } from "#providers/wording-types.ts";

export const icloudWording: ProviderWording = {
  en: {
    steps: [
      "On account.apple.com, open Sign-In and Security, then App-Specific Passwords. Two-factor authentication must be on.",
    ],
    passwordLabel: "App-specific password",
    refused:
      "The server didn’t accept this. Use an app-specific password, not your Apple Account password.",
  },
  fr: {
    steps: [
      "Sur account.apple.com, ouvrez Connexion et sécurité, puis Mots de passe pour applications. L’identification à deux facteurs doit être activée.",
    ],
    passwordLabel: "Mot de passe pour application",
    refused:
      "Le serveur a refusé. Utilisez un mot de passe pour application, pas celui de votre compte Apple.",
  },
  ja: {
    steps: [
      "account.apple.comで「サインインとセキュリティ」の「アプリ用パスワード」を開きます。2ファクタ認証を有効にしておく必要があります。",
    ],
    passwordLabel: "アプリ用パスワード",
    refused:
      "サーバーが受け付けませんでした。Apple Accountのパスワードではなく、アプリ用パスワードを使ってください。",
  },
};
