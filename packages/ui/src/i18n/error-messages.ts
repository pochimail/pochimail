/** Error screen copy per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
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
      text: "Pochimail a rencontré un imprévu. Vos emails sont en sécurité. Réessayez ; si cela continue, redémarrez l’application.",
      params: [],
    },
    "error.tryAgain": { text: "Réessayer", params: [] },
    "error.showDetails": { text: "Afficher les détails", params: [] },
    "error.hideDetails": { text: "Masquer les détails", params: [] },
  },
  ja: {
    "shell.error.title": { text: "問題が発生しました", params: [] },
    "shell.error.body": {
      text: "Pochimailで問題が発生しました。メールは安全です。もう一度お試しください。続く場合はアプリを再起動してください。",
      params: [],
    },
    "error.tryAgain": { text: "もう一度試す", params: [] },
    "error.showDetails": { text: "詳細を表示", params: [] },
    "error.hideDetails": { text: "詳細を隠す", params: [] },
  },
} as const;
