export const pochimailNotificationMessages = {
  en: {
    "settings.notifications": { text: "Notifications", params: [] },
    "settings.notifications.label": { text: "Show notifications", params: [] },
    "settings.notifications.hint": {
      text: "Pochi tells you when a check finishes or your digest is ready. Only counts, never names or subjects.",
      params: [],
    },
    "settings.saveFailed": { text: "I couldn’t save that setting. Please try again.", params: [] },
    "notify.scan-complete.title": { text: "Check finished", params: [] },
    "notify.scan-complete.body": {
      text: "{count, plural, one {# email checked} other {# emails checked}}",
      params: ["count"],
    },
    "notify.digest-ready.title": { text: "Your digest is ready", params: [] },
    "notify.digest-ready.body": {
      text: "{count, plural, one {# thing to look at} other {# things to look at}}",
      params: ["count"],
    },
    "notify.review-waiting.title": { text: "Waiting for your review", params: [] },
    "notify.review-waiting.body": {
      text: "{count, plural, one {# email to review} other {# emails to review}}",
      params: ["count"],
    },
  },
  fr: {
    "settings.notifications": { text: "Notifications", params: [] },
    "settings.notifications.label": { text: "Afficher les notifications", params: [] },
    "settings.notifications.hint": {
      text: "Pochi vous prévient à la fin d’une analyse ou quand votre résumé est prêt. Uniquement des nombres, jamais de noms ni d’objets.",
      params: [],
    },
    "settings.saveFailed": {
      text: "Je n’ai pas pu enregistrer ce réglage. Veuillez réessayer.",
      params: [],
    },
    "notify.scan-complete.title": { text: "Analyse terminée", params: [] },
    "notify.scan-complete.body": {
      text: "{count, plural, one {# e-mail analysé} other {# e-mails analysés}}",
      params: ["count"],
    },
    "notify.digest-ready.title": { text: "Votre résumé est prêt", params: [] },
    "notify.digest-ready.body": {
      text: "{count, plural, one {# élément à voir} other {# éléments à voir}}",
      params: ["count"],
    },
    "notify.review-waiting.title": { text: "En attente de votre avis", params: [] },
    "notify.review-waiting.body": {
      text: "{count, plural, one {# e-mail à vérifier} other {# e-mails à vérifier}}",
      params: ["count"],
    },
  },
  ja: {
    "settings.notifications": { text: "通知", params: [] },
    "settings.notifications.label": { text: "通知を表示", params: [] },
    "settings.notifications.hint": {
      text: "確認の完了やまとめの準備ができたときに、Pochiがお知らせします。表示するのは件数だけで、名前や件名は含みません。",
      params: [],
    },
    "settings.saveFailed": {
      text: "設定を保存できませんでした。もう一度お試しください。",
      params: [],
    },
    "notify.scan-complete.title": { text: "確認が完了しました", params: [] },
    "notify.scan-complete.body": {
      text: "{count, plural, other {#件のメールを確認しました}}",
      params: ["count"],
    },
    "notify.digest-ready.title": { text: "まとめの準備ができました", params: [] },
    "notify.digest-ready.body": {
      text: "{count, plural, other {確認するものが#件あります}}",
      params: ["count"],
    },
    "notify.review-waiting.title": { text: "確認が必要です", params: [] },
    "notify.review-waiting.body": {
      text: "{count, plural, other {確認するメールが#件あります}}",
      params: ["count"],
    },
  },
} as const;
