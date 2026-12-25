export const cleanupReadingMessages = {
  en: {
    "cleanup.reading.title": {
      text: "{count, plural, one {# email} other {# emails}} read",
      params: ["count"],
    },
    "cleanup.paused.title": {
      text: "Paused at {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "cleanup.stopped.title": { text: "Reading stopped", params: [] },
    "cleanup.stopped.detail": { text: "Moves only cover what I read.", params: [] },
    "cleanup.bar.unread": { text: "not read yet", params: [] },
    "cleanup.bar.unread.unknown": { text: "the rest", params: [] },
    "cleanup.moves.shaping": { text: "Moves", params: [] },
    "cleanup.move.wait": { text: "Wait", params: [] },
    "cleanup.mast.loading": { text: "Loading", params: [] },
  },
  fr: {
    "cleanup.reading.title": {
      text: "{count, plural, one {# email lu} other {# emails lus}}",
      params: ["count"],
    },
    "cleanup.paused.title": {
      text: "En pause à {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "cleanup.stopped.title": { text: "Lecture interrompue", params: [] },
    "cleanup.stopped.detail": {
      text: "Les actions portent seulement sur ce que j’ai lu.",
      params: [],
    },
    "cleanup.bar.unread": { text: "pas encore lus", params: [] },
    "cleanup.bar.unread.unknown": { text: "le reste", params: [] },
    "cleanup.moves.shaping": { text: "Actions", params: [] },
    "cleanup.move.wait": { text: "Patienter", params: [] },
    "cleanup.mast.loading": { text: "Chargement", params: [] },
  },
  ja: {
    "cleanup.reading.title": { text: "{count, number}件を読み込みました", params: ["count"] },
    "cleanup.paused.title": { text: "{count, number}件で一時停止中", params: ["count"] },
    "cleanup.stopped.title": { text: "読み込みが止まりました", params: [] },
    "cleanup.stopped.detail": { text: "操作の対象は読み込んだ分だけです。", params: [] },
    "cleanup.bar.unread": { text: "まだ読んでいない", params: [] },
    "cleanup.bar.unread.unknown": { text: "残り", params: [] },
    "cleanup.moves.shaping": { text: "整理の操作", params: [] },
    "cleanup.move.wait": { text: "待機中", params: [] },
    "cleanup.mast.loading": { text: "読み込み中", params: [] },
  },
} as const;
