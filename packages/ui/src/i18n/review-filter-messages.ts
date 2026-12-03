/** What a recommendation opened the type screen to show, per locale. Plain objects, so the catalogs can spread it in. */
export const reviewFilterMessages = {
  en: {
    "review.filter.delete": {
      text: "{count, plural, one {# email} other {# emails}} I suggest moving to the Trash, picked for you. Look them over, then confirm.",
      params: ["count"],
    },
    "review.filter.archive": {
      text: "{count, plural, one {# email} other {# emails}} I suggest archiving, picked for you. Look them over, then confirm.",
      params: ["count"],
    },
    "review.filter.unsubscribe": {
      text: "{count, plural, one {# email} other {# emails}} from senders you can unsubscribe from, picked for you. Look them over, then confirm.",
      params: ["count"],
    },
    "review.filter.waiting": {
      text: "{count, plural, one {# email} other {# emails}} from people waiting for your reply.",
      params: ["count"],
    },
    "review.filter.deadlines": {
      text: "{count, plural, one {# email} other {# emails}} that mention a deadline.",
      params: ["count"],
    },
    "review.filter.important": {
      text: "{count, plural, one {# email} other {# emails}} from important people.",
      params: ["count"],
    },
    "review.filter.all": { text: "Show everything", params: [] },
  },
  fr: {
    "review.filter.delete": {
      text: "{count, plural, one {# email} other {# emails}} que je propose de mettre à la corbeille, cochés pour vous. Jetez un œil, puis confirmez.",
      params: ["count"],
    },
    "review.filter.archive": {
      text: "{count, plural, one {# email} other {# emails}} que je propose d’archiver, cochés pour vous. Jetez un œil, puis confirmez.",
      params: ["count"],
    },
    "review.filter.unsubscribe": {
      text: "{count, plural, one {# email} other {# emails}} d’expéditeurs dont vous pouvez vous désabonner, cochés pour vous. Jetez un œil, puis confirmez.",
      params: ["count"],
    },
    "review.filter.waiting": {
      text: "{count, plural, one {# email} other {# emails}} de personnes qui attendent votre réponse.",
      params: ["count"],
    },
    "review.filter.deadlines": {
      text: "{count, plural, one {# email} other {# emails}} qui mentionnent une échéance.",
      params: ["count"],
    },
    "review.filter.important": {
      text: "{count, plural, one {# email} other {# emails}} de personnes importantes.",
      params: ["count"],
    },
    "review.filter.all": { text: "Tout afficher", params: [] },
  },
  ja: {
    "review.filter.delete": {
      text: "ゴミ箱への移動をおすすめする {count, number} 件のメールを選択済みです。確認してから実行してください。",
      params: ["count"],
    },
    "review.filter.archive": {
      text: "アーカイブをおすすめする {count, number} 件のメールを選択済みです。確認してから実行してください。",
      params: ["count"],
    },
    "review.filter.unsubscribe": {
      text: "配信停止できる送信元の {count, number} 件のメールを選択済みです。確認してから実行してください。",
      params: ["count"],
    },
    "review.filter.waiting": {
      text: "返信を待っている人からの {count, number} 件のメールです。",
      params: ["count"],
    },
    "review.filter.deadlines": {
      text: "期限に触れている {count, number} 件のメールです。",
      params: ["count"],
    },
    "review.filter.important": {
      text: "大切な人からの {count, number} 件のメールです。",
      params: ["count"],
    },
    "review.filter.all": { text: "すべて表示", params: [] },
  },
} as const;
