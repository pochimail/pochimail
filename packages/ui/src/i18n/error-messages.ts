export const errorMessages = {
  en: {
    "shell.error.title": { text: "Something went wrong", params: [] },
    "shell.error.body": {
      text: "Pochimail hit a snag. Your emails are safe. Try again; if it keeps happening, restart the app.",
      params: [],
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
    "error.tryAgain": { text: "再試行", params: [] },
    "error.showDetails": { text: "詳細を表示", params: [] },
    "error.hideDetails": { text: "詳細を隠す", params: [] },
  },
} as const;
