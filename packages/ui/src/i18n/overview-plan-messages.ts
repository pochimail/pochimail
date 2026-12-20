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
      text: "Its moves join your plan when I finish reading it. Nothing changes on it until you say so.",
      params: [],
    },
    "overview.alongside.next.title": { text: "When {address} is read", params: ["address"] },
    "overview.alongside.next.moves": { text: "Its moves join the plan", params: [] },
    "overview.alongside.next.moves.detail": {
      text: "With the others, in the same order",
      params: [],
    },
    "overview.alongside.next.waiting": { text: "Who waits on you there", params: [] },
    "overview.alongside.next.waiting.detail": { text: "Added to Waiting on you", params: [] },
    "overview.alongside.next.documents": { text: "Its documents", params: [] },
    "overview.alongside.next.documents.detail": {
      text: "Listed with the others in Documents",
      params: [],
    },
    "overview.alongside.accounts": { text: "Accounts", params: [] },
    "overview.plan.title": { text: "Pochi’s plan", params: [] },
    "overview.lead.note": { text: "{reason} · {size}", params: ["reason", "size"] },
    "overview.pochi.first.title": {
      text: "{count, plural, one {I read your email. Nothing has changed yet.} other {I read all # emails. Nothing has changed yet.}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "Here’s the easiest place to start. It takes about a minute, and you can undo it.",
      params: [],
    },
    "overview.pochi.sorting.title": {
      text: "I’m still sorting {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "Sorting your emails: {read, number} done. {found, plural, =0 {Nothing found yet.} one {Found # plan so far.} other {Found # plans so far.}}",
      params: ["read", "found"],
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
    "overview.mast.alongside.title": {
      text: "Lecture de {address} : {read, number} sur {total, number}.",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "Lecture de {address} : {read, number} pour l’instant.",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "Ses rangements rejoignent votre plan quand j’ai fini de le lire. Rien n’y change sans votre accord.",
      params: [],
    },
    "overview.alongside.next.title": { text: "Quand {address} sera lu", params: ["address"] },
    "overview.alongside.next.moves": { text: "Ses rangements rejoignent le plan", params: [] },
    "overview.alongside.next.moves.detail": {
      text: "Avec les autres, dans le même ordre",
      params: [],
    },
    "overview.alongside.next.waiting": { text: "Qui vous attend là-bas", params: [] },
    "overview.alongside.next.waiting.detail": {
      text: "Ajouté à « Ils attendent votre réponse »",
      params: [],
    },
    "overview.alongside.next.documents": { text: "Ses documents", params: [] },
    "overview.alongside.next.documents.detail": {
      text: "Listés avec les autres dans Documents",
      params: [],
    },
    "overview.alongside.accounts": { text: "Comptes", params: [] },
    "overview.plan.title": { text: "Le plan de Pochi", params: [] },
    "overview.lead.note": { text: "{reason} · {size}", params: ["reason", "size"] },
    "overview.pochi.first.title": {
      text: "{count, plural, one {J’ai lu votre email. Rien n’a encore changé.} other {J’ai lu vos # emails. Rien n’a encore changé.}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "Voici le plus simple pour commencer. Cela prend environ une minute, et vous pouvez annuler.",
      params: [],
    },
    "overview.pochi.sorting.title": {
      text: "Je trie encore {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "Je trie vos emails : {read, number} triés. {found, plural, =0 {Rien trouvé pour l’instant.} one {# plan trouvé pour l’instant.} other {# plans trouvés pour l’instant.}}",
      params: ["read", "found"],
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
    "overview.mast.alongside.title": {
      text: "{address} を読み込み中：{total, number}通中{read, number}通。",
      params: ["address", "read", "total"],
    },
    "overview.mast.alongside.unknown": {
      text: "{address} を読み込み中：これまで{read, number}通。",
      params: ["address", "read"],
    },
    "overview.mast.alongside.detail": {
      text: "読み終わったら、このアカウントの整理がプランに加わります。あなたが決めるまで何も変わりません。",
      params: [],
    },
    "overview.alongside.next.title": { text: "{address} を読み終わったら", params: ["address"] },
    "overview.alongside.next.moves": { text: "整理がプランに加わります", params: [] },
    "overview.alongside.next.moves.detail": { text: "ほかと同じ順番で", params: [] },
    "overview.alongside.next.waiting": { text: "返事を待っている人", params: [] },
    "overview.alongside.next.waiting.detail": { text: "「返信待ち」に追加されます", params: [] },
    "overview.alongside.next.documents": { text: "ドキュメント", params: [] },
    "overview.alongside.next.documents.detail": {
      text: "「ドキュメント」にほかと一緒に表示されます",
      params: [],
    },
    "overview.alongside.accounts": { text: "アカウント", params: [] },
    "overview.plan.title": { text: "Pochiのプラン", params: [] },
    "overview.lead.note": { text: "{reason} · {size}", params: ["reason", "size"] },
    "overview.pochi.first.title": {
      text: "{count, plural, other {#件のメールをすべて読みました。まだ何も変わっていません。}}",
      params: ["count"],
    },
    "overview.pochi.first.detail": {
      text: "まず取りかかりやすいところをご案内します。1分ほどで終わり、元に戻すこともできます。",
      params: [],
    },
    "overview.pochi.sorting.title": {
      text: "{count, plural, other {#件のメールをまだ仕分けています。}}",
      params: ["count"],
    },
    "overview.pochi.reading.title": {
      text: "メールを仕分けています：{read, number}件完了。{found, plural, =0 {まだ何も見つかっていません。} other {これまでに#件のプランが見つかりました。}}",
      params: ["read", "found"],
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
