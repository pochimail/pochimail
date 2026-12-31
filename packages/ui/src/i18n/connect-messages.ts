import { accountsMessages } from "./accounts-messages.ts";
import { imapMessages } from "./imap-messages.ts";

export const connectMessages = {
  en: {
    ...accountsMessages.en,
    ...imapMessages.en,
    "connect.title": { text: "Add an account", params: [] },
    "connect.gmail": { text: "Connect Gmail", params: [] },
    "connect.choose": { text: "Choose provider", params: [] },
    "connect.failed.title": { text: "Couldn’t connect", params: [] },
    "connect.failed.unchanged": { text: "Nothing was changed.", params: [] },
    "connect.waiting": { text: "Waiting for you to sign in in your browser…", params: [] },
    "connect.waiting.title": { text: "Continue in your browser", params: [] },
    "connect.waiting.say": { text: "Sign in on Google’s page.", params: [] },
    "connect.cancelled": { text: "Sign-in was cancelled. Nothing was connected.", params: [] },
    "connect.failed": { text: "I couldn’t connect your account. Nothing was changed.", params: [] },
    "connect.notConfigured": { text: "This build has no Google sign-in set up.", params: [] },
    "connect.providerFailed": {
      text: "I couldn’t finish signing in with Google. Check your connection and try again. Nothing was changed.",
      params: [],
    },
    "connect.storageUnavailable": {
      text: "I can’t open my local storage yet. Restart Pochimail, then try again. Nothing was changed.",
      params: [],
    },
    "connect.cancel": { text: "Cancel", params: [] },
    "connect.noAddress": {
      text: "Google didn’t share your email address, so I couldn’t connect your account. Nothing was changed.",
      params: [],
    },
    "connect.retry": { text: "Try again", params: [] },
    "connect.already": {
      text: "{address} is already connected. Pick another account, or open it.",
      params: ["address"],
    },
    "connect.already.open": { text: "Open it", params: [] },
    "connect.outlook.waiting.say": { text: "Sign in on Microsoft’s page.", params: [] },
    "connect.outlook.providerFailed": {
      text: "I couldn’t finish signing in with Microsoft. Check your connection and try again. Nothing was changed.",
      params: [],
    },
    "connect.outlook.adminApproval": {
      text: "A work or school admin must approve Pochimail before you can connect this account. Nothing was changed.",
      params: [],
    },
    "connect.outlook.noAddress": {
      text: "Microsoft didn’t share your email address, so I couldn’t connect your account. Nothing was changed.",
      params: [],
    },
    "connect.connected": { text: "Connected", params: [] },
    "connect.other": { text: "Another provider", params: [] },
  },
  fr: {
    ...accountsMessages.fr,
    ...imapMessages.fr,
    "connect.title": { text: "Ajouter un compte", params: [] },
    "connect.gmail": { text: "Connecter Gmail", params: [] },
    "connect.choose": { text: "Choisir le service de messagerie", params: [] },
    "connect.failed.title": { text: "Connexion impossible", params: [] },
    "connect.failed.unchanged": { text: "Rien n’a été modifié.", params: [] },
    "connect.waiting": {
      text: "En attente de votre connexion dans le navigateur…",
      params: [],
    },
    "connect.waiting.title": { text: "Continuez dans votre navigateur", params: [] },
    "connect.waiting.say": { text: "Connectez-vous sur la page de Google.", params: [] },
    "connect.cancelled": {
      text: "La connexion a été annulée. Aucun compte n’a été connecté.",
      params: [],
    },
    "connect.failed": {
      text: "Je n’ai pas pu connecter votre compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.notConfigured": {
      text: "Cette version ne permet pas la connexion avec Google.",
      params: [],
    },
    "connect.providerFailed": {
      text: "Je n’ai pas pu terminer la connexion avec Google. Vérifiez votre connexion, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.storageUnavailable": {
      text: "Je n’arrive pas encore à ouvrir mon stockage local. Redémarrez Pochimail, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.cancel": { text: "Annuler", params: [] },
    "connect.noAddress": {
      text: "Google n’a pas communiqué votre adresse e-mail, je n’ai donc pas pu connecter votre compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.retry": { text: "Réessayer", params: [] },
    "connect.already": {
      text: "{address} est déjà connecté. Choisissez un autre compte, ou ouvrez-le.",
      params: ["address"],
    },
    "connect.already.open": { text: "L’ouvrir", params: [] },
    "connect.outlook.waiting.say": { text: "Connectez-vous sur la page de Microsoft.", params: [] },
    "connect.outlook.providerFailed": {
      text: "Je n’ai pas pu terminer la connexion avec Microsoft. Vérifiez votre connexion, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.outlook.adminApproval": {
      text: "Un administrateur de votre organisation ou établissement doit approuver Pochimail avant de pouvoir connecter ce compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.outlook.noAddress": {
      text: "Microsoft n’a pas communiqué votre adresse e-mail, je n’ai donc pas pu connecter votre compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.connected": { text: "Connectés", params: [] },
    "connect.other": { text: "Autre service", params: [] },
  },
  ja: {
    ...accountsMessages.ja,
    ...imapMessages.ja,
    "connect.title": { text: "アカウントを追加", params: [] },
    "connect.gmail": { text: "Gmailを接続", params: [] },
    "connect.choose": { text: "メールサービスを選択", params: [] },
    "connect.failed.title": { text: "接続できませんでした", params: [] },
    "connect.failed.unchanged": { text: "何も変更されていません。", params: [] },
    "connect.waiting": { text: "ブラウザでのログインを待っています…", params: [] },
    "connect.waiting.title": { text: "ブラウザで続けてください", params: [] },
    "connect.waiting.say": { text: "Googleのページでログインしてください。", params: [] },
    "connect.cancelled": {
      text: "ログインがキャンセルされました。アカウントは接続されていません。",
      params: [],
    },
    "connect.failed": {
      text: "アカウントを接続できませんでした。何も変更されていません。",
      params: [],
    },
    "connect.notConfigured": {
      text: "このビルドではGoogleログインが設定されていません。",
      params: [],
    },
    "connect.providerFailed": {
      text: "Googleでのログインを完了できませんでした。接続を確認して、もう一度お試しください。何も変更されていません。",
      params: [],
    },
    "connect.storageUnavailable": {
      text: "ローカルの保存領域をまだ開けません。Pochimailを再起動して、もう一度お試しください。何も変更されていません。",
      params: [],
    },
    "connect.cancel": { text: "キャンセル", params: [] },
    "connect.noAddress": {
      text: "Googleからメールアドレスが提供されなかったため、アカウントを接続できませんでした。何も変更されていません。",
      params: [],
    },
    "connect.retry": { text: "再試行", params: [] },
    "connect.already": {
      text: "{address}はすでに接続されています。別のアカウントを選ぶか、このアカウントを開いてください。",
      params: ["address"],
    },
    "connect.already.open": { text: "開く", params: [] },
    "connect.outlook.waiting.say": {
      text: "Microsoftのページでログインしてください。",
      params: [],
    },
    "connect.outlook.providerFailed": {
      text: "Microsoftでのログインを完了できませんでした。接続を確認して、もう一度お試しください。何も変更されていません。",
      params: [],
    },
    "connect.outlook.adminApproval": {
      text: "この職場または学校のアカウントを接続するには、管理者によるPochimailの承認が必要です。何も変更されていません。",
      params: [],
    },
    "connect.outlook.noAddress": {
      text: "Microsoftからメールアドレスが提供されなかったため、アカウントを接続できませんでした。何も変更されていません。",
      params: [],
    },
    "connect.connected": { text: "接続済み", params: [] },
    "connect.other": { text: "その他のサービス", params: [] },
  },
} as const;
