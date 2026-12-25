export const activityLogMessages = {
  en: {
    "activity.undoArchive": { text: "Undo archive", params: [] },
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
    "activity.note.unchanged": { text: "{count, number} unchanged", params: ["count"] },
    "activity.note.undoFailed": { text: "Undo incomplete", params: [] },
    "activity.note.restored": { text: "{count, number} put back", params: ["count"] },
    "activity.note.unsubscribed": { text: "{count, number} unsubscribed", params: ["count"] },
    "activity.tile.archive": { text: "Archived", params: [] },
    "activity.tile.trash": { text: "Trash", params: [] },
    "activity.tile.unsubscribe": { text: "Unsubscribed", params: [] },
    "activity.sheet.archive": { text: "{count, number} archived", params: ["count"] },
    "activity.sheet.trash": { text: "{count, number} moved to Trash", params: ["count"] },
    "activity.pickAll": { text: "Pick all", params: [] },
    "activity.pickNone": { text: "Pick none", params: [] },
    "activity.unsubscribeFinal": { text: "Unsubscribes can’t be undone.", params: [] },
    "activity.undoPartial": {
      text: "{count, plural, one {Put back # email.} other {Put back # emails.}} Not put back: {rest, number}.",
      params: ["count", "rest"],
    },
  },
  fr: {
    "activity.undoArchive": { text: "Annuler l’archivage", params: [] },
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
    "activity.note.unchanged": {
      text: "{count, plural, one {# inchangé} other {# inchangés}}",
      params: ["count"],
    },
    "activity.note.undoFailed": { text: "Annulation incomplète", params: [] },
    "activity.note.restored": {
      text: "{count, plural, one {# restauré} other {# restaurés}}",
      params: ["count"],
    },
    "activity.note.unsubscribed": {
      text: "{count, plural, one {# désabonnement} other {# désabonnements}}",
      params: ["count"],
    },
    "activity.tile.archive": { text: "Archivés", params: [] },
    "activity.tile.trash": { text: "Corbeille", params: [] },
    "activity.tile.unsubscribe": { text: "Désabonnements", params: [] },
    "activity.sheet.archive": {
      text: "{count, plural, one {# e-mail archivé} other {# e-mails archivés}}",
      params: ["count"],
    },
    "activity.sheet.trash": {
      text: "{count, plural, one {# e-mail à la corbeille} other {# e-mails à la corbeille}}",
      params: ["count"],
    },
    "activity.pickAll": { text: "Tout cocher", params: [] },
    "activity.pickNone": { text: "Tout décocher", params: [] },
    "activity.unsubscribeFinal": { text: "Un désabonnement ne peut pas être annulé.", params: [] },
    "activity.undoPartial": {
      text: "{count, plural, one {# e-mail restauré.} other {# e-mails restaurés.}} Non restaurés : {rest, number}.",
      params: ["count", "rest"],
    },
  },
  ja: {
    "activity.undoArchive": { text: "アーカイブを取り消す", params: [] },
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
    "activity.note.unchanged": { text: "{count, plural, other {#件は未変更}}", params: ["count"] },
    "activity.note.undoFailed": { text: "一部を戻せませんでした", params: [] },
    "activity.note.restored": {
      text: "{count, plural, other {#件を戻しました}}",
      params: ["count"],
    },
    "activity.note.unsubscribed": {
      text: "{count, plural, other {配信停止#件}}",
      params: ["count"],
    },
    "activity.tile.archive": { text: "アーカイブ", params: [] },
    "activity.tile.trash": { text: "ゴミ箱", params: [] },
    "activity.tile.unsubscribe": { text: "配信停止", params: [] },
    "activity.sheet.archive": {
      text: "{count, plural, other {#件をアーカイブ}}",
      params: ["count"],
    },
    "activity.sheet.trash": {
      text: "{count, plural, other {#件をゴミ箱へ移動}}",
      params: ["count"],
    },
    "activity.pickAll": { text: "すべて選択", params: [] },
    "activity.pickNone": { text: "選択を解除", params: [] },
    "activity.unsubscribeFinal": { text: "配信停止は元に戻せません。", params: [] },
    "activity.undoPartial": {
      text: "{count, plural, other {#件のメールを元に戻しました。}}戻せなかったメール：{rest, number}件",
      params: ["count", "rest"],
    },
  },
} as const;
