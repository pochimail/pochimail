/** Overview: Pochi’s plan and the action buttons per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const overviewPlanMessages = {
  en: {
    "overview.plan.title": { text: "Pochi’s plan", params: [] },
    "overview.plan.clear": {
      text: "Nothing needs you right now. I’ll tell you when that changes.",
      params: [],
    },
    "overview.plan.checking": { text: "Still checking your inbox…", params: [] },
    "overview.plan.waiting": {
      text: "{count, plural, one {# person is} other {# people are}} waiting for your reply. Start with them.",
      params: ["count"],
    },
    "overview.plan.deadlines": {
      text: "{count, plural, one {# email mentions} other {# emails mention}} a deadline. Have a look before it passes.",
      params: ["count"],
    },
    "overview.plan.important": {
      text: "{count, plural, one {# email is} other {# emails are}} from people you often reply to.",
      params: ["count"],
    },
    "overview.plan.promotions": {
      text: "I found {count, plural, one {# old promotion} other {# old promotions}} you can move to Trash.",
      params: ["count"],
    },
    "overview.plan.alerts": {
      text: "I found {count, plural, one {# alert email} other {# alert emails}} you can archive.",
      params: ["count"],
    },
    "overview.plan.newsletters": {
      text: "I found {count, plural, one {# newsletter} other {# newsletters}} you can unsubscribe from.",
      params: ["count"],
    },
    "overview.see.waiting": {
      text: "See {count, plural, one {# person} other {# people}}",
      params: ["count"],
    },
    "overview.see.deadlines": {
      text: "See {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.see.important": {
      text: "See {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.see.promotions": {
      text: "See {count, plural, one {# promotion} other {# promotions}}",
      params: ["count"],
    },
    "overview.see.alerts": {
      text: "See {count, plural, one {# alert} other {# alerts}}",
      params: ["count"],
    },
    "overview.see.newsletters": {
      text: "See {count, plural, one {# newsletter} other {# newsletters}}",
      params: ["count"],
    },
  },
  fr: {
    "overview.plan.title": { text: "Le plan de Pochi", params: [] },
    "overview.plan.clear": {
      text: "Rien ne vous attend pour l’instant. Je vous préviendrai si cela change.",
      params: [],
    },
    "overview.plan.checking": { text: "Je vérifie encore votre boîte…", params: [] },
    "overview.plan.waiting": {
      text: "{count, plural, one {# personne attend} other {# personnes attendent}} votre réponse. Commencez par elles.",
      params: ["count"],
    },
    "overview.plan.deadlines": {
      text: "{count, plural, one {# email mentionne} other {# emails mentionnent}} une échéance. Jetez-y un œil avant qu’elle passe.",
      params: ["count"],
    },
    "overview.plan.important": {
      text: "{count, plural, one {# email vient} other {# emails viennent}} de personnes à qui vous répondez souvent.",
      params: ["count"],
    },
    "overview.plan.promotions": {
      text: "J’ai trouvé {count, plural, one {# ancienne promotion} other {# anciennes promotions}} à mettre à la corbeille.",
      params: ["count"],
    },
    "overview.plan.alerts": {
      text: "J’ai trouvé {count, plural, one {# email d’alerte} other {# emails d’alerte}} à archiver.",
      params: ["count"],
    },
    "overview.plan.newsletters": {
      text: "J’ai trouvé {count, plural, one {# newsletter} other {# newsletters}} dont vous pouvez vous désabonner.",
      params: ["count"],
    },
    "overview.see.waiting": {
      text: "Voir {count, plural, one {# personne} other {# personnes}}",
      params: ["count"],
    },
    "overview.see.deadlines": {
      text: "Voir {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.see.important": {
      text: "Voir {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.see.promotions": {
      text: "Voir {count, plural, one {# promotion} other {# promotions}}",
      params: ["count"],
    },
    "overview.see.alerts": {
      text: "Voir {count, plural, one {# alerte} other {# alertes}}",
      params: ["count"],
    },
    "overview.see.newsletters": {
      text: "Voir {count, plural, one {# newsletter} other {# newsletters}}",
      params: ["count"],
    },
  },
  ja: {
    "overview.plan.title": { text: "Pochiのプラン", params: [] },
    "overview.plan.clear": {
      text: "今、対応が必要なものはありません。変わったらお知らせします。",
      params: [],
    },
    "overview.plan.checking": { text: "受信トレイを確認しています…", params: [] },
    "overview.plan.waiting": {
      text: "{count, plural, other {#人}}があなたの返信を待っています。まずはこの方たちから。",
      params: ["count"],
    },
    "overview.plan.deadlines": {
      text: "{count, plural, other {#件}}のメールに期限があります。過ぎる前に確認しましょう。",
      params: ["count"],
    },
    "overview.plan.important": {
      text: "{count, plural, other {#件}}は、よく返信する相手からのメールです。",
      params: ["count"],
    },
    "overview.plan.promotions": {
      text: "古い広告メール{count, plural, other {#件}}をゴミ箱に移せます。",
      params: ["count"],
    },
    "overview.plan.alerts": {
      text: "通知メール{count, plural, other {#件}}をアーカイブできます。",
      params: ["count"],
    },
    "overview.plan.newsletters": {
      text: "配信を停止できるニュースレターが{count, plural, other {#件}}あります。",
      params: ["count"],
    },
    "overview.see.waiting": { text: "{count, plural, other {#人}}を見る", params: ["count"] },
    "overview.see.deadlines": { text: "{count, plural, other {#件}}を見る", params: ["count"] },
    "overview.see.important": { text: "{count, plural, other {#件}}を見る", params: ["count"] },
    "overview.see.promotions": {
      text: "広告メール{count, plural, other {#件}}を見る",
      params: ["count"],
    },
    "overview.see.alerts": {
      text: "通知メール{count, plural, other {#件}}を見る",
      params: ["count"],
    },
    "overview.see.newsletters": {
      text: "ニュースレター{count, plural, other {#件}}を見る",
      params: ["count"],
    },
  },
} as const;
