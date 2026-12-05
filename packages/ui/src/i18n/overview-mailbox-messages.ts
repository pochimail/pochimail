/** Overview, Your mailbox: the dashboard per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const overviewMailboxMessages = {
  en: {
    "overview.mailbox.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "overview.mailbox.size": { text: "in your mailbox", params: [] },
    "overview.mailbox.canGo": { text: "can go", params: [] },
    "overview.mailbox.canGoSize": { text: "can go · {size}", params: ["size"] },
    "overview.mailbox.waiting": {
      text: "{count, plural, one {person waiting} other {people waiting}}",
      params: ["count"],
    },
    "overview.mailbox.growth.title": { text: "Growth", params: [] },
    "overview.mailbox.growth.pace": {
      text: "About {count, number} emails a month",
      params: ["count"],
    },
    "overview.mailbox.growth.summary": {
      text: "Emails in your mailbox, month by month",
      params: [],
    },
    "overview.mailbox.growth.young": {
      text: "Your mailbox is new here. The line appears as more email arrives.",
      params: [],
    },
    "overview.mailbox.growth.flat": { text: "No new email in the last two years.", params: [] },
    "overview.mailbox.space.title": { text: "Space", params: [] },
    "overview.mailbox.space.stays": { text: "Stays", params: [] },
    "overview.mailbox.space.canGo": { text: "Can go", params: [] },
    "overview.mailbox.space.summary": {
      text: "How much of your mailbox stays and how much can go",
      params: [],
    },
    "overview.mailbox.space.account": {
      text: "{count, plural, one {# email} other {# emails}} · {size}",
      params: ["count", "size"],
    },
    "overview.mailbox.types.title": { text: "By type", params: [] },
    "overview.mailbox.types.hint": { text: "Select a type to open its section", params: [] },
    "overview.mailbox.types.trend": { text: "{type}: emails per month", params: ["type"] },
    "overview.mailbox.types.share": { text: "{percent, number}%", params: ["percent"] },
    "overview.mailbox.types.canGo": { text: "Can go", params: [] },
    "overview.mailbox.types.handled": { text: "Handled", params: [] },
    "overview.mailbox.types.summary": {
      text: "{type}: the share that can go and the share handled",
      params: ["type"],
    },
    "overview.mailbox.types.nothing": { text: "Nothing to clean right now", params: [] },
    "overview.mailbox.types.notCleaned": { text: "Not a cleanup list", params: [] },
  },
  fr: {
    "overview.mailbox.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "overview.mailbox.size": { text: "dans votre boîte mail", params: [] },
    "overview.mailbox.canGo": { text: "à retirer", params: [] },
    "overview.mailbox.canGoSize": { text: "à retirer · {size}", params: ["size"] },
    "overview.mailbox.waiting": {
      text: "{count, plural, one {personne attend} other {personnes attendent}}",
      params: ["count"],
    },
    "overview.mailbox.growth.title": { text: "Croissance", params: [] },
    "overview.mailbox.growth.pace": {
      text: "Environ {count, number} emails par mois",
      params: ["count"],
    },
    "overview.mailbox.growth.summary": {
      text: "Emails dans votre boîte mail, mois par mois",
      params: [],
    },
    "overview.mailbox.growth.young": {
      text: "Votre boîte mail est toute neuve ici. La courbe apparaîtra à mesure que des emails arrivent.",
      params: [],
    },
    "overview.mailbox.growth.flat": {
      text: "Aucun nouvel email depuis deux ans.",
      params: [],
    },
    "overview.mailbox.space.title": { text: "Espace", params: [] },
    "overview.mailbox.space.stays": { text: "Reste", params: [] },
    "overview.mailbox.space.canGo": { text: "À retirer", params: [] },
    "overview.mailbox.space.summary": {
      text: "La part de votre boîte mail qui reste et celle qui peut partir",
      params: [],
    },
    "overview.mailbox.space.account": {
      text: "{count, plural, one {# email} other {# emails}} · {size}",
      params: ["count", "size"],
    },
    "overview.mailbox.types.title": { text: "Par type", params: [] },
    "overview.mailbox.types.hint": {
      text: "Sélectionnez un type pour ouvrir sa section",
      params: [],
    },
    "overview.mailbox.types.trend": { text: "{type} : emails par mois", params: ["type"] },
    "overview.mailbox.types.share": { text: "{percent, number} %", params: ["percent"] },
    "overview.mailbox.types.canGo": { text: "À retirer", params: [] },
    "overview.mailbox.types.handled": { text: "Traités", params: [] },
    "overview.mailbox.types.summary": {
      text: "{type} : la part à retirer et la part traitée",
      params: ["type"],
    },
    "overview.mailbox.types.nothing": { text: "Rien à nettoyer pour l’instant", params: [] },
    "overview.mailbox.types.notCleaned": { text: "Pas une liste de nettoyage", params: [] },
  },
  ja: {
    "overview.mailbox.emails": { text: "{count, plural, other {件のメール}}", params: ["count"] },
    "overview.mailbox.size": { text: "メールボックスの容量", params: [] },
    "overview.mailbox.canGo": { text: "整理できます", params: [] },
    "overview.mailbox.canGoSize": { text: "整理できます · {size}", params: ["size"] },
    "overview.mailbox.waiting": {
      text: "{count, plural, other {人が返信待ち}}",
      params: ["count"],
    },
    "overview.mailbox.growth.title": { text: "増え方", params: [] },
    "overview.mailbox.growth.pace": { text: "月に約{count, number}件", params: ["count"] },
    "overview.mailbox.growth.summary": {
      text: "メールボックスのメール数を月ごとに表示",
      params: [],
    },
    "overview.mailbox.growth.young": {
      text: "このメールボックスは新しく追加されました。メールが届くと線が表示されます。",
      params: [],
    },
    "overview.mailbox.growth.flat": { text: "過去2年間、新しいメールはありません。", params: [] },
    "overview.mailbox.space.title": { text: "容量", params: [] },
    "overview.mailbox.space.stays": { text: "残すもの", params: [] },
    "overview.mailbox.space.canGo": { text: "整理できるもの", params: [] },
    "overview.mailbox.space.summary": {
      text: "メールボックスのうち残す分と整理できる分",
      params: [],
    },
    "overview.mailbox.space.account": {
      text: "{count, plural, other {#件}} · {size}",
      params: ["count", "size"],
    },
    "overview.mailbox.types.title": { text: "種類別", params: [] },
    "overview.mailbox.types.hint": { text: "種類を選ぶと、そのセクションを開きます", params: [] },
    "overview.mailbox.types.trend": { text: "{type}：月ごとのメール数", params: ["type"] },
    "overview.mailbox.types.share": { text: "{percent, number}%", params: ["percent"] },
    "overview.mailbox.types.canGo": { text: "整理できる", params: [] },
    "overview.mailbox.types.handled": { text: "対応済み", params: [] },
    "overview.mailbox.types.summary": {
      text: "{type}：整理できる割合と対応済みの割合",
      params: ["type"],
    },
    "overview.mailbox.types.nothing": { text: "今のところ整理するものはありません", params: [] },
    "overview.mailbox.types.notCleaned": { text: "整理の対象ではありません", params: [] },
  },
} as const;
