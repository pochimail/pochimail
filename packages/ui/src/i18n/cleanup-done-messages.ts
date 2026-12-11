export const cleanupDoneMessages = {
  en: {
    "cleanup.done.title": { text: "Nothing to clear. Every move is done.", params: [] },
    "cleanup.done.detail": {
      text: "{count, plural, =0 {New mail shows up here after each check.} one {In the last 30 days you cleared # email. New mail shows up here after each check.} other {In the last 30 days you cleared # emails. New mail shows up here after each check.}}",
      params: ["count"],
    },
    "cleanup.done.call": { text: "Go through your call", params: [] },
    "cleanup.done.activity": { text: "See it in Activity", params: [] },
    "cleanup.signedOut.title": { text: "{account} signed out", params: ["account"] },
    "cleanup.signedOut.detail": {
      text: "Its emails wait until you sign in again. Nothing was lost.",
      params: [],
    },
    "cleanup.signedOut.action": { text: "Sign in again", params: [] },
  },
  fr: {
    "cleanup.done.title": { text: "Rien à ranger. Tous les rangements sont faits.", params: [] },
    "cleanup.done.detail": {
      text: "{count, plural, =0 {Le nouveau courrier apparaît ici après chaque vérification.} one {Ces 30 derniers jours, vous avez rangé # email. Le nouveau courrier apparaît ici après chaque vérification.} other {Ces 30 derniers jours, vous avez rangé # emails. Le nouveau courrier apparaît ici après chaque vérification.}}",
      params: ["count"],
    },
    "cleanup.done.call": { text: "Passer en revue vos décisions", params: [] },
    "cleanup.done.activity": { text: "Voir dans Activité", params: [] },
    "cleanup.signedOut.title": { text: "{account} est déconnecté", params: ["account"] },
    "cleanup.signedOut.detail": {
      text: "Ses emails attendent que vous vous reconnectiez. Rien n’est perdu.",
      params: [],
    },
    "cleanup.signedOut.action": { text: "Se reconnecter", params: [] },
  },
  ja: {
    "cleanup.done.title": { text: "片付けるものはありません。すべて完了しました。", params: [] },
    "cleanup.done.detail": {
      text: "{count, plural, =0 {新しいメールは確認のたびにここに表示されます。} other {この30日間で#件を片付けました。新しいメールは確認のたびにここに表示されます。}}",
      params: ["count"],
    },
    "cleanup.done.call": { text: "あなたが決めるメールを見る", params: [] },
    "cleanup.done.activity": { text: "アクティビティで見る", params: [] },
    "cleanup.signedOut.title": { text: "{account}はサインアウトしています", params: ["account"] },
    "cleanup.signedOut.detail": {
      text: "もう一度サインインするまで、そのメールは待機します。何も失われていません。",
      params: [],
    },
    "cleanup.signedOut.action": { text: "もう一度サインイン", params: [] },
  },
} as const;
