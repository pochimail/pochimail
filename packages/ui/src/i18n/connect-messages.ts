import { accountsMessages } from "./accounts-messages.ts";
import { passwordMessages } from "./password-messages.ts";

export const connectMessages = {
  en: {
    ...accountsMessages.en,
    ...passwordMessages.en,
    "connect.title": { text: "Add an account", params: [] },
    "connect.provider": { text: "Connect {provider}", params: ["provider"] },
    "connect.choose": { text: "Choose provider", params: [] },
    "connect.failed.title": { text: "Couldn’t connect", params: [] },
    "connect.failed.unchanged": { text: "Nothing was changed.", params: [] },
    "connect.waiting": { text: "Waiting for you to sign in in your browser…", params: [] },
    "connect.waiting.title": { text: "Continue in your browser", params: [] },
    "connect.waiting.say": { text: "Sign in on {vendor}’s page.", params: ["vendor"] },
    "connect.cancelled": { text: "Sign-in was cancelled. Nothing was connected.", params: [] },
    "connect.failed": { text: "I couldn’t connect your account. Nothing was changed.", params: [] },
    "connect.notConfigured": {
      text: "This build has no {vendor} sign-in set up.",
      params: ["vendor"],
    },
    "connect.providerFailed": {
      text: "I couldn’t finish signing in with {vendor}. Check your connection and try again. Nothing was changed.",
      params: ["vendor"],
    },
    "connect.storageUnavailable": {
      text: "I can’t open my local storage yet. Restart Pochimail, then try again. Nothing was changed.",
      params: [],
    },
    "connect.cancel": { text: "Cancel", params: [] },
    "connect.noAddress": {
      text: "{vendor} didn’t share your email address, so I couldn’t connect your account. Nothing was changed.",
      params: ["vendor"],
    },
    "connect.retry": { text: "Try again", params: [] },
    "connect.already": {
      text: "{address} is already connected. Pick another account, or open it.",
      params: ["address"],
    },
    "connect.already.open": { text: "Open it", params: [] },
    "connect.adminApproval": {
      text: "A work or school admin must approve Pochimail before you can connect this account. Nothing was changed.",
      params: [],
    },
    "connect.connected": { text: "Connected", params: [] },
  },
  fr: {
    ...accountsMessages.fr,
    ...passwordMessages.fr,
    "connect.title": { text: "Ajouter un compte", params: [] },
    "connect.provider": { text: "Connecter {provider}", params: ["provider"] },
    "connect.choose": { text: "Choisir le service de messagerie", params: [] },
    "connect.failed.title": { text: "Connexion impossible", params: [] },
    "connect.failed.unchanged": { text: "Rien n’a été modifié.", params: [] },
    "connect.waiting": {
      text: "En attente de votre connexion dans le navigateur…",
      params: [],
    },
    "connect.waiting.title": { text: "Continuez dans votre navigateur", params: [] },
    "connect.waiting.say": {
      text: "Connectez-vous sur la page de connexion {vendor}.",
      params: ["vendor"],
    },
    "connect.cancelled": {
      text: "La connexion a été annulée. Aucun compte n’a été connecté.",
      params: [],
    },
    "connect.failed": {
      text: "Je n’ai pas pu connecter votre compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.notConfigured": {
      text: "Cette version ne permet pas la connexion avec {vendor}.",
      params: ["vendor"],
    },
    "connect.providerFailed": {
      text: "Je n’ai pas pu terminer la connexion avec {vendor}. Vérifiez votre connexion, puis réessayez. Rien n’a été modifié.",
      params: ["vendor"],
    },
    "connect.storageUnavailable": {
      text: "Je n’arrive pas encore à ouvrir mon stockage local. Redémarrez Pochimail, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.cancel": { text: "Annuler", params: [] },
    "connect.noAddress": {
      text: "{vendor} n’a pas communiqué votre adresse e-mail, je n’ai donc pas pu connecter votre compte. Rien n’a été modifié.",
      params: ["vendor"],
    },
    "connect.retry": { text: "Réessayer", params: [] },
    "connect.already": {
      text: "{address} est déjà connecté. Choisissez un autre compte, ou ouvrez-le.",
      params: ["address"],
    },
    "connect.already.open": { text: "L’ouvrir", params: [] },
    "connect.adminApproval": {
      text: "Un administrateur de votre organisation ou établissement doit approuver Pochimail avant de pouvoir connecter ce compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.connected": { text: "Connectés", params: [] },
  },
  ja: {
    ...accountsMessages.ja,
    ...passwordMessages.ja,
    "connect.title": { text: "アカウントを追加", params: [] },
    "connect.provider": { text: "{provider}を接続", params: ["provider"] },
    "connect.choose": { text: "メールサービスを選択", params: [] },
    "connect.failed.title": { text: "接続できませんでした", params: [] },
    "connect.failed.unchanged": { text: "何も変更されていません。", params: [] },
    "connect.waiting": { text: "ブラウザでのログインを待っています…", params: [] },
    "connect.waiting.title": { text: "ブラウザで続けてください", params: [] },
    "connect.waiting.say": { text: "{vendor}のページでログインしてください。", params: ["vendor"] },
    "connect.cancelled": {
      text: "ログインがキャンセルされました。アカウントは接続されていません。",
      params: [],
    },
    "connect.failed": {
      text: "アカウントを接続できませんでした。何も変更されていません。",
      params: [],
    },
    "connect.notConfigured": {
      text: "このビルドでは{vendor}ログインが設定されていません。",
      params: ["vendor"],
    },
    "connect.providerFailed": {
      text: "{vendor}でのログインを完了できませんでした。接続を確認して、もう一度お試しください。何も変更されていません。",
      params: ["vendor"],
    },
    "connect.storageUnavailable": {
      text: "ローカルの保存領域をまだ開けません。Pochimailを再起動して、もう一度お試しください。何も変更されていません。",
      params: [],
    },
    "connect.cancel": { text: "キャンセル", params: [] },
    "connect.noAddress": {
      text: "{vendor}からメールアドレスが提供されなかったため、アカウントを接続できませんでした。何も変更されていません。",
      params: ["vendor"],
    },
    "connect.retry": { text: "再試行", params: [] },
    "connect.already": {
      text: "{address}はすでに接続されています。別のアカウントを選ぶか、このアカウントを開いてください。",
      params: ["address"],
    },
    "connect.already.open": { text: "開く", params: [] },
    "connect.adminApproval": {
      text: "この職場または学校のアカウントを接続するには、管理者によるPochimailの承認が必要です。何も変更されていません。",
      params: [],
    },
    "connect.connected": { text: "接続済み", params: [] },
  },
} as const;
