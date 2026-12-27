export const errorMessages = {
  en: {
    "shell.error.title": { text: "Something went wrong", params: [] },
    "shell.error.body": {
      text: "Pochimail hit a snag. Your emails are safe. Try again; if it keeps happening, restart the app.",
      params: [],
    },
    "shell.error.detail.storage": {
      text: "Local data could not be read ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.load": {
      text: "Part of the app failed to load ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.network": {
      text: "A network connection could not be completed ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.display": {
      text: "A screen could not be displayed ({cause})",
      params: ["cause"],
    },
    "error.tryAgain": { text: "Try again", params: [] },
    "error.showDetails": { text: "Show details", params: [] },
    "error.hideDetails": { text: "Hide details", params: [] },
  },
  fr: {
    "shell.error.title": { text: "Un problème est survenu", params: [] },
    "shell.error.body": {
      text: "Pochimail a rencontré un problème. Vos e-mails ne risquent rien. Réessayez et, si cela continue, redémarrez l’application.",
      params: [],
    },
    "shell.error.detail.storage": {
      text: "Impossible de lire les données locales ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.load": {
      text: "Une partie de l’application n’a pas pu se charger ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.network": {
      text: "Impossible d’établir la connexion réseau ({cause})",
      params: ["cause"],
    },
    "shell.error.detail.display": {
      text: "Impossible d’afficher cet écran ({cause})",
      params: ["cause"],
    },
    "error.tryAgain": { text: "Réessayer", params: [] },
    "error.showDetails": { text: "Afficher les détails", params: [] },
    "error.hideDetails": { text: "Masquer les détails", params: [] },
  },
  ja: {
    "shell.error.title": { text: "問題が発生しました", params: [] },
    "shell.error.body": {
      text: "Pochimailで問題が発生しました。メールに影響はありません。もう一度お試しください。何度も起こる場合はアプリを再起動してください。",
      params: [],
    },
    "shell.error.detail.storage": {
      text: "ローカルデータを読み込めませんでした（{cause}）",
      params: ["cause"],
    },
    "shell.error.detail.load": {
      text: "アプリの一部を読み込めませんでした（{cause}）",
      params: ["cause"],
    },
    "shell.error.detail.network": {
      text: "ネットワーク接続を完了できませんでした（{cause}）",
      params: ["cause"],
    },
    "shell.error.detail.display": {
      text: "画面を表示できませんでした（{cause}）",
      params: ["cause"],
    },
    "error.tryAgain": { text: "再試行", params: [] },
    "error.showDetails": { text: "詳細を表示", params: [] },
    "error.hideDetails": { text: "詳細を隠す", params: [] },
  },
} as const;
