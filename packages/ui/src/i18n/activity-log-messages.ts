export const activityLogMessages = {
  en: {
    "activity.undoArchive": { text: "Undo archive", params: [] },
    "activity.earlierThisMonth": { text: "Earlier this month", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, one {email} other {emails}} in 30 days",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "Putting back {count, plural, one {# email} other {# emails}}…",
      params: ["count"],
    },
    "activity.putBack": {
      text: "Put back {count, plural, one {# email} other {# emails}}. They’re where they were before.",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "Put back {count, plural, one {# email} other {# emails}}. They’re where they were before. You stay unsubscribed.",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": { text: "You stay unsubscribed.", params: [] },
    "activity.undoFailed.unsubscribed.detail": {
      text: "Undo didn’t finish: some emails may not have moved back. You stay unsubscribed. Try Undo again.",
      params: [],
    },
    "activity.error.stale": {
      text: "I couldn’t refresh your activity. What you see may be out of date.",
      params: [],
    },
    "activity.empty.plan": { text: "Go to Overview", params: [] },
  },
  fr: {
    "activity.undoArchive": { text: "Annuler l’archivage", params: [] },
    "activity.earlierThisMonth": { text: "Plus tôt ce mois-ci", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, one {e-mail} other {e-mails}} en 30 jours",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "Restauration de {count, plural, one {# e-mail} other {# e-mails}}…",
      params: ["count"],
    },
    "activity.putBack": {
      text: "{count, plural, one {# e-mail restauré. Il est revenu à sa place.} other {# e-mails restaurés. Ils sont revenus à leur place.}}",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "{count, plural, one {# e-mail restauré. Il est revenu à sa place.} other {# e-mails restaurés. Ils sont revenus à leur place.}} Vous restez désabonné.",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": { text: "Vous restez désabonné.", params: [] },
    "activity.undoFailed.unsubscribed.detail": {
      text: "L’annulation est incomplète : certains e-mails ne sont peut-être pas revenus. Vous restez désabonné. Cliquez de nouveau sur Annuler.",
      params: [],
    },
    "activity.error.stale": {
      text: "Je n’ai pas pu actualiser l’activité. L’affichage n’est peut-être plus à jour.",
      params: [],
    },
    "activity.empty.plan": { text: "Aller à la vue d’ensemble", params: [] },
  },
  ja: {
    "activity.undoArchive": { text: "アーカイブを取り消す", params: [] },
    "activity.earlierThisMonth": { text: "今月", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, other {件}}（過去30日間）",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "{count, plural, other {#件のメール}}を元に戻しています…",
      params: ["count"],
    },
    "activity.putBack": {
      text: "{count, plural, other {#件のメール}}を元に戻しました。以前の場所にあります。",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "{count, plural, other {#件のメール}}を元に戻しました。以前の場所にあります。配信は停止したままです。",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": { text: "配信停止はそのままです。", params: [] },
    "activity.undoFailed.unsubscribed.detail": {
      text: "元に戻す処理が完了しませんでした。一部のメールが戻っていない可能性があります。配信は停止したままです。もう一度「元に戻す」をお試しください。",
      params: [],
    },
    "activity.error.stale": {
      text: "アクティビティを更新できませんでした。表示が古い可能性があります。",
      params: [],
    },
    "activity.empty.plan": { text: "概要を開く", params: [] },
  },
} as const;
