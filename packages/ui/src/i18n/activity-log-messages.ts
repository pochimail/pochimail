export const activityLogMessages = {
  en: {
    "activity.undoArchive": { text: "Undo archive", params: [] },
    "activity.earlierThisMonth": { text: "Earlier this month", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, one {email} other {emails}} handled in 30 days",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "Putting back {count, plural, one {# email} other {# emails}}…",
      params: ["count"],
    },
    "activity.undoing.detail": { text: "Back to where they were before.", params: [] },
    "activity.putBack": {
      text: "Put back {count, plural, one {# email} other {# emails}}. They’re where they were before.",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "Put back {count, plural, one {# email} other {# emails}}. They’re where they were before. You stay unsubscribed.",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": {
      text: "Undone. The emails are back. You stay unsubscribed.",
      params: [],
    },
    "activity.undoFailed.unsubscribed.detail": {
      text: "Undo didn’t finish: some emails may not have moved back. You stay unsubscribed. Try Undo again.",
      params: [],
    },
    "activity.error.stale": {
      text: "I couldn’t refresh your activity. What you see may be out of date.",
      params: [],
    },
    "activity.empty.plan": { text: "See Pochi’s plan", params: [] },
    "activity.next.title": { text: "How a line gets here", params: [] },
    "activity.next.confirm": { text: "You confirm a move", params: [] },
    "activity.next.confirm.detail": {
      text: "In Clean up, or from the plan on Overview",
      params: [],
    },
    "activity.next.write": { text: "I write it down", params: [] },
    "activity.next.write.detail": {
      text: "What changed, on how many accounts, and when",
      params: [],
    },
    "activity.next.undo": { text: "Undo while the Trash keeps them", params: [] },
    "activity.next.undo.detail": {
      text: "About 30 days. Unsubscribe is the one act that is final.",
      params: [],
    },
  },
  fr: {
    "activity.undoArchive": { text: "Annuler l’archivage", params: [] },
    "activity.earlierThisMonth": { text: "Plus tôt ce mois-ci", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, one {email traité} other {emails traités}} en 30 jours",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "Je remets {count, plural, one {# email} other {# emails}} en place…",
      params: ["count"],
    },
    "activity.undoing.detail": { text: "Là où ils étaient avant.", params: [] },
    "activity.putBack": {
      text: "{count, plural, one {# email remis} other {# emails remis}} en place. Ils sont là où ils étaient avant.",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "{count, plural, one {# email remis} other {# emails remis}} en place. Ils sont là où ils étaient avant. Vous restez désabonné.",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": {
      text: "Annulé. Les emails sont revenus. Vous restez désabonné.",
      params: [],
    },
    "activity.undoFailed.unsubscribed.detail": {
      text: "L’annulation n’est pas allée au bout : certains emails ne sont peut-être pas revenus. Vous restez désabonné. Réessayez Annuler.",
      params: [],
    },
    "activity.error.stale": {
      text: "Je n’ai pas pu actualiser votre activité. Ce que vous voyez n’est peut-être plus à jour.",
      params: [],
    },
    "activity.empty.plan": { text: "Voir le plan de Pochi", params: [] },
    "activity.next.title": { text: "Comment une ligne arrive ici", params: [] },
    "activity.next.confirm": { text: "Vous confirmez un rangement", params: [] },
    "activity.next.confirm.detail": {
      text: "Dans Nettoyer, ou depuis le plan de la vue d’ensemble",
      params: [],
    },
    "activity.next.write": { text: "Je le note", params: [] },
    "activity.next.write.detail": {
      text: "Ce qui a changé, sur combien de comptes, et quand",
      params: [],
    },
    "activity.next.undo": { text: "Annuler tant que la corbeille les garde", params: [] },
    "activity.next.undo.detail": {
      text: "Environ 30 jours. Le désabonnement est le seul acte définitif.",
      params: [],
    },
  },
  ja: {
    "activity.undoArchive": { text: "アーカイブを取り消す", params: [] },
    "activity.earlierThisMonth": { text: "今月", params: [] },
    "activity.summary.handled": {
      text: "{count, plural, other {件のメール}}を30日間で処理",
      params: ["count"],
    },
    "activity.undoing.title": {
      text: "{count, plural, other {#件のメール}}を元に戻しています…",
      params: ["count"],
    },
    "activity.undoing.detail": { text: "以前の場所に戻ります。", params: [] },
    "activity.putBack": {
      text: "{count, plural, other {#件のメール}}を元に戻しました。以前の場所にあります。",
      params: ["count"],
    },
    "activity.putBack.unsubscribed": {
      text: "{count, plural, other {#件のメール}}を元に戻しました。以前の場所にあります。配信は停止したままです。",
      params: ["count"],
    },
    "activity.undone.unsubscribed.detail": {
      text: "元に戻しました。メールは元の場所にあります。配信は停止したままです。",
      params: [],
    },
    "activity.undoFailed.unsubscribed.detail": {
      text: "元に戻す処理が完了しませんでした。一部のメールが戻っていない可能性があります。配信は停止したままです。もう一度「元に戻す」をお試しください。",
      params: [],
    },
    "activity.error.stale": {
      text: "アクティビティを更新できませんでした。表示が古い可能性があります。",
      params: [],
    },
    "activity.empty.plan": { text: "Pochiのプランを見る", params: [] },
    "activity.next.title": { text: "ここに記録されるまで", params: [] },
    "activity.next.confirm": { text: "整理を確定する", params: [] },
    "activity.next.confirm.detail": { text: "「整理する」または概要のプランから", params: [] },
    "activity.next.write": { text: "私が記録します", params: [] },
    "activity.next.write.detail": {
      text: "何が、いくつのアカウントで、いつ変わったか",
      params: [],
    },
    "activity.next.undo": { text: "ゴミ箱にある間は元に戻せます", params: [] },
    "activity.next.undo.detail": {
      text: "約30日間。配信停止だけは取り消せません。",
      params: [],
    },
  },
} as const;
