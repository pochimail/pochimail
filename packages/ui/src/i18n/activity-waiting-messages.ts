/** Moves that wait for the connection, and the ones cancelled before they left. */
export const activityWaitingMessages = {
  en: {
    "activity.pending.archive.title": {
      text: "Waiting to archive {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.pending.trash.title": {
      text: "Waiting to move {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["count"],
    },
    "activity.pending.detail": { text: "This happens when you’re back online.", params: [] },
    "activity.pending.sent.detail": {
      text: "It may already have been sent, so I can’t cancel it.",
      params: [],
    },
    "activity.cancelled.title": {
      text: "Didn’t move {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.cancelled.detail": { text: "You cancelled this. Nothing changed.", params: [] },
    "activity.cancel": { text: "Don’t move", params: [] },
    "activity.waiting": { text: "Waiting", params: [] },
    "activity.cancelTooLate": {
      text: "I couldn’t cancel all of it: some may already have been sent.",
      params: [],
    },
    "activity.cancelFailed": { text: "I couldn’t cancel that. Try again.", params: [] },
  },
  fr: {
    "activity.pending.archive.title": {
      text: "En attente d’archivage : {count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "activity.pending.trash.title": {
      text: "En attente de mise à la corbeille : {count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "activity.pending.detail": { text: "Cela se fera au retour de la connexion.", params: [] },
    "activity.pending.sent.detail": {
      text: "La demande est peut-être déjà partie : je ne peux pas l’annuler.",
      params: [],
    },
    "activity.cancelled.title": {
      text: "{count, plural, one {# e-mail non déplacé} other {# e-mails non déplacés}}",
      params: ["count"],
    },
    "activity.cancelled.detail": { text: "Vous avez annulé. Rien n’a changé.", params: [] },
    "activity.cancel": { text: "Ne pas déplacer", params: [] },
    "activity.waiting": { text: "En attente", params: [] },
    "activity.cancelTooLate": {
      text: "Je n’ai pas tout annulé : une partie est peut-être déjà partie.",
      params: [],
    },
    "activity.cancelFailed": { text: "Je n’ai pas pu annuler. Réessayez.", params: [] },
  },
  ja: {
    "activity.pending.archive.title": {
      text: "{count, plural, other {#件}}のメールがアーカイブ待ちです",
      params: ["count"],
    },
    "activity.pending.trash.title": {
      text: "{count, plural, other {#件}}のメールがゴミ箱への移動待ちです",
      params: ["count"],
    },
    "activity.pending.detail": { text: "オンラインに戻ると実行します。", params: [] },
    "activity.pending.sent.detail": {
      text: "すでに送信された可能性があるため、取り消せません。",
      params: [],
    },
    "activity.cancelled.title": {
      text: "{count, plural, other {#件}}のメールは移動しませんでした",
      params: ["count"],
    },
    "activity.cancelled.detail": { text: "取り消しました。何も変わっていません。", params: [] },
    "activity.cancel": { text: "移動しない", params: [] },
    "activity.waiting": { text: "待機中", params: [] },
    "activity.cancelTooLate": {
      text: "一部はすでに送信された可能性があり、取り消せませんでした。",
      params: [],
    },
    "activity.cancelFailed": { text: "取り消せませんでした。もう一度お試しください。", params: [] },
  },
} as const;
