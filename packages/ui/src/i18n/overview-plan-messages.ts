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
      text: "{count, plural, one {# sender has a recent unopened notice} other {# senders have recent unopened notices}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, one {# sender is someone you have replied to} other {# senders are people you have replied to}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "See who", params: [] },
    "overview.see.deadlines": { text: "See notices", params: [] },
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
      text: "Ses actions s’ajouteront à votre plan à la fin.",
      params: [],
    },
    "overview.alongside.accounts": { text: "Comptes", params: [] },
    "overview.plan.title": { text: "Le plan de Pochi", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, =0 {Rien à nettoyer} one {# e-mail à nettoyer} other {# e-mails à nettoyer}}",
      params: ["count"],
    },
    "overview.pochi.sorting.title": {
      text: "Je trie encore {count, plural, one {# e-mail} other {# e-mails}}.",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "Tri de vos e-mails : {read, number} lus. {found, plural, =0 {Rien à proposer pour l’instant.} one {# plan trouvé.} other {# plans trouvés.}}",
      params: ["read", "found"],
    },
    "overview.pochi.checking.title": { text: "Lecture de vos e-mails", params: [] },
    "overview.pochi.quiet.title": { text: "Rien ne vous attend aujourd’hui.", params: [] },
    "overview.waiting.title": {
      text: "{count, plural, one {# personne attend votre réponse} other {# personnes attendent votre réponse}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {Vous n’avez pas encore répondu} one {La plus ancienne attend depuis # jour} other {La plus ancienne attend depuis # jours}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, one {# expéditeur a un avis récent non lu} other {# expéditeurs ont des avis récents non lus}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, one {# expéditeur à qui vous avez déjà répondu} other {# expéditeurs à qui vous avez déjà répondu}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "Voir qui", params: [] },
    "overview.see.deadlines": { text: "Voir les avis", params: [] },
    "overview.see.important": { text: "Voir les e-mails importants", params: [] },
    "overview.see.promotions": { text: "Voir les promotions", params: [] },
    "overview.see.alerts": { text: "Voir les alertes", params: [] },
    "overview.see.newsletters": { text: "Voir les lettres d’information", params: [] },
  },
  ja: {
    "overview.mast.alongside.title": {
      text: "{address}を読み込み中：{total, number}件中{read, number}件",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "{address}を読み込み中：{read, number}件",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "読み込みが終わると、このアカウントの操作もプランに追加します。",
      params: [],
    },
    "overview.alongside.accounts": { text: "アカウント", params: [] },
    "overview.plan.title": { text: "Pochiのプラン", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, =0 {整理するものはありません} other {整理できるメールが#件あります}}",
      params: ["count"],
    },
    "overview.pochi.sorting.title": {
      text: "{count, plural, other {残り#件のメールを仕分けています。}}",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "メールを仕分けています。{read, number}件を読み込みました。{found, plural, =0 {提案はまだありません。} other {#件のプランが見つかりました。}}",
      params: ["read", "found"],
    },
    "overview.pochi.checking.title": { text: "メールを読み込んでいます", params: [] },
    "overview.pochi.quiet.title": { text: "今日、対応が必要なものはありません。", params: [] },
    "overview.waiting.title": {
      text: "{count, plural, other {#人が返信を待っています}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {まだ返信していません} other {最も古いものは#日前から待っています}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, other {#件の送信元に最近の未読のお知らせがあります}}",
      params: ["count"],
    },
    "overview.important.title": {
      text: "{count, plural, other {返信したことのある送信元が#件います}}",
      params: ["count"],
    },
    "overview.see.waiting": { text: "相手を確認", params: [] },
    "overview.see.deadlines": { text: "お知らせを見る", params: [] },
    "overview.see.important": { text: "大切なメールを見る", params: [] },
    "overview.see.promotions": { text: "広告メールを見る", params: [] },
    "overview.see.alerts": { text: "通知メールを見る", params: [] },
    "overview.see.newsletters": { text: "ニュースレターを見る", params: [] },
  },
} as const;
