/** Model download copy per locale (Setup). No model, tier or file name here: those live in Settings (#314). */
export const modelsMessages = {
  en: {
    "models.title": { text: "Getting Pochi's brain ready", params: [] },
    "models.hint": {
      text: "This happens once, in the background. Pochi already organizes your email with simple rules meanwhile.",
      params: [],
    },
    "models.left.gb": { text: "{size, number} GB left", params: ["size"] },
    "models.left.mb": { text: "{size, number} MB left", params: ["size"] },
    "models.eta.soon": { text: "Less than a minute", params: [] },
    "models.eta.few": { text: "A few minutes", params: [] },
    "models.eta.many": { text: "About {minutes, number} minutes", params: ["minutes"] },
    "models.verifying": { text: "Checking the download", params: [] },
    "models.paused": { text: "Paused while you are offline. It resumes by itself.", params: [] },
    "models.failed": { text: "The download did not finish.", params: [] },
    "models.retry": { text: "Try again", params: [] },
  },
  fr: {
    "models.title": { text: "Pochi prépare son cerveau", params: [] },
    "models.hint": {
      text: "Cela se fait une seule fois, en arrière-plan. En attendant, Pochi organise déjà vos emails avec des règles simples.",
      params: [],
    },
    "models.left.gb": { text: "Encore {size, number} Go", params: ["size"] },
    "models.left.mb": { text: "Encore {size, number} Mo", params: ["size"] },
    "models.eta.soon": { text: "Moins d’une minute", params: [] },
    "models.eta.few": { text: "Quelques minutes", params: [] },
    "models.eta.many": { text: "Environ {minutes, number} minutes", params: ["minutes"] },
    "models.verifying": { text: "Vérification du téléchargement", params: [] },
    "models.paused": {
      text: "En pause tant que vous êtes hors ligne. Il reprend tout seul.",
      params: [],
    },
    "models.failed": { text: "Le téléchargement n’a pas abouti.", params: [] },
    "models.retry": { text: "Réessayer", params: [] },
  },
  ja: {
    "models.title": { text: "Pochiの頭脳を準備しています", params: [] },
    "models.hint": {
      text: "この準備は一度だけ、バックグラウンドで行われます。その間もPochiは簡単なルールでメールを整理します。",
      params: [],
    },
    "models.left.gb": { text: "残り{size, number} GB", params: ["size"] },
    "models.left.mb": { text: "残り{size, number} MB", params: ["size"] },
    "models.eta.soon": { text: "1分未満", params: [] },
    "models.eta.few": { text: "数分", params: [] },
    "models.eta.many": { text: "約{minutes, number}分", params: ["minutes"] },
    "models.verifying": { text: "ダウンロードを確認しています", params: [] },
    "models.paused": { text: "オフラインのため一時停止中です。自動で再開します。", params: [] },
    "models.failed": { text: "ダウンロードが完了しませんでした。", params: [] },
    "models.retry": { text: "もう一度試す", params: [] },
  },
};
