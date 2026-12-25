export const overviewPlanMessages = {
  en: {
    "overview.mast.alongside.title": {
      text: "Reading {address}: {read, number} of {total, number}.",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "Reading {address}: {read, number} so far.",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "Its moves join your plan when I finish.",
      params: [],
    },
    "overview.alongside.accounts": { text: "Accounts", params: [] },
    "overview.plan.title": { text: "Pochi’s plan", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, =0 {Nothing to clear} one {# email to clear} other {# emails to clear}}",
      params: ["count"],
    },
    "overview.pochi.sorting.title": {
      text: "I’m still sorting {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "Sorting your emails: {read, number} read so far. {found, plural, =0 {Nothing found yet.} one {Found # plan so far.} other {Found # plans so far.}}",
      params: ["read", "found"],
    },
    "overview.pochi.checking.title": { text: "Reading your email", params: [] },
    "overview.pochi.quiet.title": { text: "Nothing needs you today.", params: [] },
    "overview.waiting.title": {
      text: "{count, plural, one {# person is waiting on you} other {# people are waiting on you}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {You haven’t replied yet} one {The oldest has waited # day} other {The oldest has waited # days}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, one {# sender mentions a deadline} other {# senders mention a deadline}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, one {# sender is someone you often reply to} other {# senders are people you often reply to}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "See who", params: [] },
    "overview.see.deadlines": { text: "See deadlines", params: [] },
    "overview.see.important": { text: "See important emails", params: [] },
    "overview.see.promotions": { text: "Review promotions", params: [] },
    "overview.see.alerts": { text: "Review alerts", params: [] },
    "overview.see.newsletters": { text: "Review newsletters", params: [] },
  },
  fr: {
    "overview.mast.alongside.title": {
      text: "Lecture de {address} : {read, number} sur {total, number}.",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "Lecture de {address} : {read, number} pour l’instant.",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "Ses actions rejoindront votre plan quand j’aurai fini.",
      params: [],
    },
    "overview.alongside.accounts": { text: "Comptes", params: [] },
    "overview.plan.title": { text: "Le plan de Pochi", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, =0 {Rien à nettoyer} one {# email à nettoyer} other {# emails à nettoyer}}",
      params: ["count"],
    },
    "overview.pochi.sorting.title": {
      text: "Je trie encore {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "Je trie vos emails : {read, number} lus pour l’instant. {found, plural, =0 {Rien trouvé pour l’instant.} one {# plan trouvé pour l’instant.} other {# plans trouvés pour l’instant.}}",
      params: ["read", "found"],
    },
    "overview.pochi.checking.title": { text: "Lecture de vos emails", params: [] },
    "overview.pochi.quiet.title": { text: "Rien ne vous attend aujourd’hui.", params: [] },
    "overview.waiting.title": {
      text: "{count, plural, one {# personne vous attend} other {# personnes vous attendent}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {Vous n’avez pas encore répondu} one {La plus ancienne attend depuis # jour} other {La plus ancienne attend depuis # jours}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, one {# expéditeur mentionne une échéance} other {# expéditeurs mentionnent une échéance}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, one {# expéditeur à qui vous répondez souvent} other {# expéditeurs à qui vous répondez souvent}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "Voir qui", params: [] },
    "overview.see.deadlines": { text: "Voir les échéances", params: [] },
    "overview.see.important": { text: "Voir les emails importants", params: [] },
    "overview.see.promotions": { text: "Voir les promotions", params: [] },
    "overview.see.alerts": { text: "Voir les alertes", params: [] },
    "overview.see.newsletters": { text: "Voir les newsletters", params: [] },
  },
  ja: {
    "overview.mast.alongside.title": {
      text: "{address} を読み込み中：{total, number}通中{read, number}通。",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "{address} を読み込み中：これまで{read, number}通。",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "読み込みが終わると、プランに加わります。",
      params: [],
    },
    "overview.alongside.accounts": { text: "アカウント", params: [] },
    "overview.plan.title": { text: "Pochiのプラン", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, =0 {整理するものはありません} other {整理できるメール#件}}",
      params: ["count"],
    },
    "overview.pochi.sorting.title": {
      text: "{count, plural, other {#件のメールをまだ仕分けています。}}",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "メールを仕分けています：これまでに{read, number}件を読みました。{found, plural, =0 {まだ何も見つかっていません。} other {これまでに#件のプランが見つかりました。}}",
      params: ["read", "found"],
    },
    "overview.pochi.checking.title": { text: "メールを読み込んでいます", params: [] },
    "overview.pochi.quiet.title": { text: "今日、対応が必要なものはありません。", params: [] },
    "overview.waiting.title": {
      text: "{count, plural, other {#人があなたの返信を待っています}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {まだ返信していません} other {いちばん古いものは#日待っています}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, other {#件の送信者のメールに期限があります}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, other {よく返信する送信者が#件あります}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "対象の人を見る", params: [] },
    "overview.see.deadlines": { text: "期限を見る", params: [] },
    "overview.see.important": { text: "大切なメールを見る", params: [] },
    "overview.see.promotions": { text: "広告メールを見る", params: [] },
    "overview.see.alerts": { text: "通知メールを見る", params: [] },
    "overview.see.newsletters": { text: "ニュースレターを見る", params: [] },
  },
} as const;
