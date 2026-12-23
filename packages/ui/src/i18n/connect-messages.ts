import { accountsMessages } from "./accounts-messages.ts";

export const connectMessages = {
  en: {
    ...accountsMessages.en,
    "connect.title": { text: "Add an account", params: [] },
    "connect.description": {
      text: "Your other accounts keep working while I read this one.",
      params: [],
    },
    "connect.gmail": { text: "Continue with Gmail", params: [] },
    "connect.waiting": { text: "Waiting for you to sign in in your browser…", params: [] },
    "connect.waiting.title": { text: "Over to your browser.", params: [] },
    "connect.waiting.say": {
      text: "I opened Google’s sign-in page. Approve there and come back; I’ll wait.",
      params: [],
    },
    "connect.waiting.detail": {
      text: "Your browser shows Google’s own page. When you approve, it comes back here by itself.",
      params: [],
    },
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
    "connect.connected": { text: "Connected", params: [] },
    "connect.back": { text: "Back", params: [] },
    "connect.promises.heading": { text: "My promises", params: [] },
    "connect.promise.local.title": {
      text: "Your email is only processed on this {device}.",
      params: ["device"],
    },
    "connect.promise.local.body": {
      text: "No Pochimail server, no cloud AI.",
      params: [],
    },
    "connect.promise.readOnly.title": { text: "I start read-only.", params: [] },
    "connect.promise.readOnly.body": {
      text: "I ask before my first change, and you can undo it.",
      params: [],
    },
    "connect.promise.password.title": { text: "I never see your password.", params: [] },
    "connect.promise.password.body": {
      text: "You sign in with Google.",
      params: [],
    },
  },
  fr: {
    ...accountsMessages.fr,
    "connect.title": { text: "Ajouter un compte", params: [] },
    "connect.description": {
      text: "Vos autres comptes continuent de fonctionner pendant que je lis celui-ci.",
      params: [],
    },
    "connect.gmail": { text: "Continuer avec Gmail", params: [] },
    "connect.waiting": {
      text: "J’attends que vous vous connectiez dans votre navigateur…",
      params: [],
    },
    "connect.waiting.title": { text: "À vous, dans le navigateur.", params: [] },
    "connect.waiting.say": {
      text: "J’ai ouvert la page de connexion de Google. Validez-y puis revenez ; je vous attends.",
      params: [],
    },
    "connect.waiting.detail": {
      text: "Votre navigateur affiche la page de Google. Quand vous validez, l’app reprend toute seule.",
      params: [],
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
      text: "Cette version n’a pas de connexion Google configurée.",
      params: [],
    },
    "connect.providerFailed": {
      text: "Je n’ai pas pu terminer la connexion avec Google. Vérifiez votre connexion, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.storageUnavailable": {
      text: "Je ne peux pas encore ouvrir mon stockage local. Redémarrez Pochimail, puis réessayez. Rien n’a été modifié.",
      params: [],
    },
    "connect.cancel": { text: "Annuler", params: [] },
    "connect.noAddress": {
      text: "Google n’a pas partagé votre adresse email, je n’ai donc pas pu connecter votre compte. Rien n’a été modifié.",
      params: [],
    },
    "connect.retry": { text: "Réessayer", params: [] },
    "connect.already": {
      text: "{address} est déjà connecté. Choisissez un autre compte, ou ouvrez-le.",
      params: ["address"],
    },
    "connect.already.open": { text: "L’ouvrir", params: [] },
    "connect.connected": { text: "Connectés", params: [] },
    "connect.back": { text: "Retour", params: [] },
    "connect.promises.heading": { text: "Mes promesses", params: [] },
    "connect.promise.local.title": {
      text: "Vos emails sont traités uniquement sur votre {device}.",
      params: ["device"],
    },
    "connect.promise.local.body": {
      text: "Aucun serveur Pochimail, aucune IA dans le cloud.",
      params: [],
    },
    "connect.promise.readOnly.title": { text: "Je commence en lecture seule.", params: [] },
    "connect.promise.readOnly.body": {
      text: "Je demande avant mon premier changement, et vous pouvez l’annuler.",
      params: [],
    },
    "connect.promise.password.title": { text: "Je ne vois jamais votre mot de passe.", params: [] },
    "connect.promise.password.body": {
      text: "Vous vous connectez avec Google.",
      params: [],
    },
  },
  ja: {
    ...accountsMessages.ja,
    "connect.title": { text: "アカウントを追加", params: [] },
    "connect.description": {
      text: "このアカウントを読み込む間も、ほかのアカウントはそのまま使えます。",
      params: [],
    },
    "connect.gmail": { text: "Gmailで続行", params: [] },
    "connect.waiting": { text: "ブラウザでのサインインをお待ちしています…", params: [] },
    "connect.waiting.title": { text: "ブラウザで続けてください。", params: [] },
    "connect.waiting.say": {
      text: "Google のサインインページを開きました。そこで許可して戻ってきてください。お待ちしています。",
      params: [],
    },
    "connect.waiting.detail": {
      text: "ブラウザに Google のページが表示されます。許可すると自動でここに戻ります。",
      params: [],
    },
    "connect.cancelled": {
      text: "サインインはキャンセルされました。アカウントは接続されていません。",
      params: [],
    },
    "connect.failed": {
      text: "アカウントを接続できませんでした。何も変更していません。",
      params: [],
    },
    "connect.notConfigured": {
      text: "このビルドにはGoogleサインインが設定されていません。",
      params: [],
    },
    "connect.providerFailed": {
      text: "Googleでのサインインを完了できませんでした。接続を確認してもう一度お試しください。何も変更していません。",
      params: [],
    },
    "connect.storageUnavailable": {
      text: "ローカルストレージをまだ開けません。Pochimailを再起動してもう一度お試しください。何も変更していません。",
      params: [],
    },
    "connect.cancel": { text: "キャンセル", params: [] },
    "connect.noAddress": {
      text: "Googleからメールアドレスが共有されなかったため、アカウントを接続できませんでした。何も変更していません。",
      params: [],
    },
    "connect.retry": { text: "もう一度試す", params: [] },
    "connect.already": {
      text: "{address} はすでに接続されています。別のアカウントを選ぶか、開いてください。",
      params: ["address"],
    },
    "connect.already.open": { text: "開く", params: [] },
    "connect.connected": { text: "接続済み", params: [] },
    "connect.back": { text: "戻る", params: [] },
    "connect.promises.heading": { text: "お約束", params: [] },
    "connect.promise.local.title": {
      text: "メールはこの{device}の中だけで処理します。",
      params: ["device"],
    },
    "connect.promise.local.body": {
      text: "Pochimailのサーバーも、クラウドAIも使いません。",
      params: [],
    },
    "connect.promise.readOnly.title": { text: "最初は読み取りのみです。", params: [] },
    "connect.promise.readOnly.body": {
      text: "最初の変更の前に確認します。変更は元に戻せます。",
      params: [],
    },
    "connect.promise.password.title": { text: "パスワードを見ることはありません。", params: [] },
    "connect.promise.password.body": {
      text: "サインインはGoogleで行います。",
      params: [],
    },
  },
} as const;
