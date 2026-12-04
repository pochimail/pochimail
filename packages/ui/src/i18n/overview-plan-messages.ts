/** Overview, Today: Pochi’s line, the plan rows and their buttons per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const overviewPlanMessages = {
  en: {
    "overview.tab.label": { text: "Overview views", params: [] },
    "overview.tab.today": { text: "Today", params: [] },
    "overview.tab.mailbox": { text: "Your mailbox", params: [] },
    "overview.pochi.from": { text: "From Pochi", params: [] },
    "overview.plan.title": { text: "Pochi’s plan", params: [] },
    "overview.start.title": { text: "Start here", params: [] },
    "overview.start.then": { text: "Then, when you’re ready", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, one {I read your email. Nothing has changed yet.} other {I read all # emails. Nothing has changed yet.}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "Here’s the easiest place to start. It takes about a minute, and you can undo it.",
      params: [],
    },
    "overview.pochi.attention.title": {
      text: "{count, plural, one {# thing needs you today.} other {# things need you today.}}",
      params: ["count"],
    },
    "overview.pochi.attention.waiting": {
      text: "{days, plural, =0 {Start with the people waiting on you.} one {Start with the people waiting on you. The oldest has waited # day.} other {Start with the people waiting on you. The oldest has waited # days.}}",
      params: ["days"],
    },
    "overview.pochi.attention.deadlines": {
      text: "Start with the emails that mention a deadline.",
      params: [],
    },
    "overview.pochi.attention.important": {
      text: "Start with the emails from people you often reply to.",
      params: [],
    },
    "overview.pochi.cleanup.title": {
      text: "I found {count, plural, one {# email} other {# emails}} you can clean up.",
      params: ["count"],
    },
    "overview.pochi.cleanup.detail": {
      text: "Nothing changes until you approve it, and you can undo it.",
      params: [],
    },
    "overview.pochi.checking.title": { text: "I’m still reading your emails.", params: [] },
    "overview.pochi.checking.detail": { text: "What I find will show here.", params: [] },
    "overview.pochi.quiet.title": { text: "Nothing needs you today.", params: [] },
    "overview.pochi.quiet.detail": {
      text: "I’ll check again when new email arrives.",
      params: [],
    },
    "overview.waiting.title": {
      text: "{count, plural, one {# person is waiting on you} other {# people are waiting on you}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {You haven’t replied yet} one {The oldest has waited # day} other {The oldest has waited # days}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, one {# email mentions a deadline} other {# emails mention a deadline}}",
      params: ["count"],
    },
    "overview.deadlines.detail": { text: "Dates I found in your emails", params: [] },
    "overview.important.title": {
      text: "{count, plural, one {# email is from someone you often reply to} other {# emails are from people you often reply to}}",
      params: ["count"],
    },
    "overview.important.detail": { text: "I never include them in a cleanup", params: [] },
    "overview.rec.newsletters.sentence": {
      text: "Unsubscribe from {count, plural, one {# newsletter} other {# newsletters}}",
      params: ["count"],
    },
    "overview.rec.newsletters.reason": { text: "Regular senders you can leave", params: [] },
    "overview.rec.promotions.sentence": {
      text: "Move {count, plural, one {# old promotion} other {# old promotions}} to Trash",
      params: ["count"],
    },
    "overview.rec.promotions.reason": { text: "Sales and marketing", params: [] },
    "overview.rec.notifications.sentence": {
      text: "Archive {count, plural, one {# alert email} other {# alert emails}}",
      params: ["count"],
    },
    "overview.rec.notifications.reason": { text: "Automated, not from people", params: [] },
    "overview.see.waiting": { text: "See who", params: [] },
    "overview.see.deadlines": { text: "See deadlines", params: [] },
    "overview.see.important": { text: "See important emails", params: [] },
    "overview.see.promotions": { text: "Review promotions", params: [] },
    "overview.see.alerts": { text: "Review alerts", params: [] },
    "overview.see.newsletters": { text: "Review newsletters", params: [] },
  },
  fr: {
    "overview.tab.label": { text: "Vues de la vue d’ensemble", params: [] },
    "overview.tab.today": { text: "Aujourd’hui", params: [] },
    "overview.tab.mailbox": { text: "Votre boîte mail", params: [] },
    "overview.pochi.from": { text: "De la part de Pochi", params: [] },
    "overview.plan.title": { text: "Le plan de Pochi", params: [] },
    "overview.start.title": { text: "Pour commencer", params: [] },
    "overview.start.then": { text: "Ensuite, quand vous voulez", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, one {J’ai lu votre email. Rien n’a encore changé.} other {J’ai lu vos # emails. Rien n’a encore changé.}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "Voici le plus simple pour commencer. Cela prend environ une minute, et vous pouvez annuler.",
      params: [],
    },
    "overview.pochi.attention.title": {
      text: "{count, plural, one {# chose vous attend aujourd’hui.} other {# choses vous attendent aujourd’hui.}}",
      params: ["count"],
    },
    "overview.pochi.attention.waiting": {
      text: "{days, plural, =0 {Commencez par les personnes qui vous attendent.} one {Commencez par les personnes qui vous attendent. La plus ancienne attend depuis # jour.} other {Commencez par les personnes qui vous attendent. La plus ancienne attend depuis # jours.}}",
      params: ["days"],
    },
    "overview.pochi.attention.deadlines": {
      text: "Commencez par les emails qui mentionnent une échéance.",
      params: [],
    },
    "overview.pochi.attention.important": {
      text: "Commencez par les emails de personnes à qui vous répondez souvent.",
      params: [],
    },
    "overview.pochi.cleanup.title": {
      text: "J’ai trouvé {count, plural, one {# email} other {# emails}} à nettoyer.",
      params: ["count"],
    },
    "overview.pochi.cleanup.detail": {
      text: "Rien ne change sans votre accord, et vous pouvez annuler.",
      params: [],
    },
    "overview.pochi.checking.title": { text: "Je lis encore vos emails.", params: [] },
    "overview.pochi.checking.detail": { text: "Ce que je trouve s’affichera ici.", params: [] },
    "overview.pochi.quiet.title": { text: "Rien ne vous attend aujourd’hui.", params: [] },
    "overview.pochi.quiet.detail": {
      text: "Je vérifierai à nouveau à l’arrivée de nouveaux emails.",
      params: [],
    },
    "overview.waiting.title": {
      text: "{count, plural, one {# personne vous attend} other {# personnes vous attendent}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {Vous n’avez pas encore répondu} one {La plus ancienne attend depuis # jour} other {La plus ancienne attend depuis # jours}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, one {# email mentionne une échéance} other {# emails mentionnent une échéance}}",
      params: ["count"],
    },
    "overview.deadlines.detail": { text: "Des dates repérées dans vos emails", params: [] },
    "overview.important.title": {
      text: "{count, plural, one {# email d’une personne à qui vous répondez souvent} other {# emails de personnes à qui vous répondez souvent}}",
      params: ["count"],
    },
    "overview.important.detail": {
      text: "Je ne les inclus jamais dans un nettoyage",
      params: [],
    },
    "overview.rec.newsletters.sentence": {
      text: "Se désabonner de {count, plural, one {# newsletter} other {# newsletters}}",
      params: ["count"],
    },
    "overview.rec.newsletters.reason": {
      text: "Des expéditeurs réguliers que vous pouvez quitter",
      params: [],
    },
    "overview.rec.promotions.sentence": {
      text: "Mettre {count, plural, one {# ancienne promotion} other {# anciennes promotions}} à la corbeille",
      params: ["count"],
    },
    "overview.rec.promotions.reason": { text: "Ventes et marketing", params: [] },
    "overview.rec.notifications.sentence": {
      text: "Archiver {count, plural, one {# email d’alerte} other {# emails d’alerte}}",
      params: ["count"],
    },
    "overview.rec.notifications.reason": { text: "Automatiques, pas de personnes", params: [] },
    "overview.see.waiting": { text: "Voir qui", params: [] },
    "overview.see.deadlines": { text: "Voir les échéances", params: [] },
    "overview.see.important": { text: "Voir les emails importants", params: [] },
    "overview.see.promotions": { text: "Voir les promotions", params: [] },
    "overview.see.alerts": { text: "Voir les alertes", params: [] },
    "overview.see.newsletters": { text: "Voir les newsletters", params: [] },
  },
  ja: {
    "overview.tab.label": { text: "概要の表示切り替え", params: [] },
    "overview.tab.today": { text: "今日", params: [] },
    "overview.tab.mailbox": { text: "メールボックス", params: [] },
    "overview.pochi.from": { text: "Pochiより", params: [] },
    "overview.plan.title": { text: "Pochiのプラン", params: [] },
    "overview.start.title": { text: "ここから始めましょう", params: [] },
    "overview.start.then": { text: "そのあとで、準備ができたら", params: [] },
    "overview.pochi.first.title": {
      text: "{count, plural, other {#件のメールをすべて読みました。まだ何も変わっていません。}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "まず取りかかりやすいところをご案内します。1分ほどで終わり、元に戻すこともできます。",
      params: [],
    },
    "overview.pochi.attention.title": {
      text: "{count, plural, other {今日はあなたの対応が必要なことが#件あります。}}",
      params: ["count"],
    },
    "overview.pochi.attention.waiting": {
      text: "{days, plural, =0 {まずは返信を待っている人から。} other {まずは返信を待っている人から。いちばん古いものは#日待っています。}}",
      params: ["days"],
    },
    "overview.pochi.attention.deadlines": {
      text: "まずは期限のあるメールから。",
      params: [],
    },
    "overview.pochi.attention.important": {
      text: "まずはよく返信する相手からのメールから。",
      params: [],
    },
    "overview.pochi.cleanup.title": {
      text: "{count, plural, other {整理できるメールが#件あります。}}",
      params: ["count"],
    },
    "overview.pochi.cleanup.detail": {
      text: "承認するまで何も変わらず、元に戻すこともできます。",
      params: [],
    },
    "overview.pochi.checking.title": { text: "メールを読んでいます。", params: [] },
    "overview.pochi.checking.detail": { text: "見つけたものはここに表示されます。", params: [] },
    "overview.pochi.quiet.title": { text: "今日、対応が必要なものはありません。", params: [] },
    "overview.pochi.quiet.detail": {
      text: "新しいメールが届いたら、また確認します。",
      params: [],
    },
    "overview.waiting.title": {
      text: "{count, plural, other {#人があなたの返信を待っています}}",
      params: ["count"],
    },
    "overview.waiting.detail": {
      text: "{days, plural, =0 {まだ返信していません} other {いちばん古いものは#日待っています}}",
      params: ["days"],
    },
    "overview.deadlines.title": {
      text: "{count, plural, other {#件のメールに期限があります}}",
      params: ["count"],
    },
    "overview.deadlines.detail": { text: "メールの中で見つけた日付です", params: [] },
    "overview.important.title": {
      text: "{count, plural, other {#件がよく返信する相手からのメールです}}",
      params: ["count"],
    },
    "overview.important.detail": { text: "整理の対象には含めません", params: [] },
    "overview.rec.newsletters.sentence": {
      text: "ニュースレター{count, plural, other {#件}}の配信を停止する",
      params: ["count"],
    },
    "overview.rec.newsletters.reason": { text: "退会できる定期配信の送信元です", params: [] },
    "overview.rec.promotions.sentence": {
      text: "古い広告メール{count, plural, other {#件}}をゴミ箱に移す",
      params: ["count"],
    },
    "overview.rec.promotions.reason": { text: "セールや宣伝", params: [] },
    "overview.rec.notifications.sentence": {
      text: "通知メール{count, plural, other {#件}}をアーカイブする",
      params: ["count"],
    },
    "overview.rec.notifications.reason": { text: "自動送信で、個人からではありません", params: [] },
    "overview.see.waiting": { text: "対象の人を見る", params: [] },
    "overview.see.deadlines": { text: "期限を見る", params: [] },
    "overview.see.important": { text: "大切なメールを見る", params: [] },
    "overview.see.promotions": { text: "広告メールを見る", params: [] },
    "overview.see.alerts": { text: "通知メールを見る", params: [] },
    "overview.see.newsletters": { text: "ニュースレターを見る", params: [] },
  },
} as const;
