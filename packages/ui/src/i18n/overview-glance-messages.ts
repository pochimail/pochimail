export const overviewGlanceMessages = {
  en: {
    "overview.mast.paused.title": {
      text: "Paused at {read, number} of {total, number}.",
      params: ["read", "total"],
    },
    "overview.mast.paused.unknown": {
      text: "Paused after {read, plural, one {# email} other {# emails}}.",
      params: ["read"],
    },
    "overview.mast.paused.detail": { text: "I keep what I read. Go on when you like.", params: [] },
    "overview.mast.paused.action": { text: "Go on", params: [] },
    "overview.mast.offline.title": {
      text: "No connection, so I can’t check for new mail.",
      params: [],
    },
    "overview.mast.offline.detail": {
      text: "Everything below is from your last check.",
      params: [],
    },
    "overview.mast.signedOut.title": {
      text: "{name} signed out, so I can’t read it.",
      params: ["name"],
    },
    "overview.mast.signedOut.detail": {
      text: "Its figures are from your last check. Nothing was lost.",
      params: [],
    },
    "overview.mast.signedOut.action": { text: "Sign in again", params: [] },
    "overview.glance.title": { text: "At a glance", params: [] },
    "overview.glance.new": { text: "new since your last check", params: [] },
    "overview.glance.people": {
      text: "{count, plural, one {# from a person} other {# from people}}",
      params: ["count"],
    },
    "overview.glance.sorted": {
      text: "{count, plural, one {email sorted} other {emails sorted}}",
      params: ["count"],
    },
    "overview.glance.waiting": {
      text: "{count, plural, one {person waiting on you} other {people waiting on you}}",
      params: ["count"],
    },
    "overview.glance.canGo": { text: "can go", params: [] },
    "overview.glance.documents": {
      text: "{count, plural, one {document to save} other {documents to save}}",
      params: ["count"],
    },
    "overview.wait.title": { text: "Waiting on you", params: [] },
    "overview.wait.all": { text: "See all {count, number}", params: ["count"] },
    "overview.wait.empty.title": { text: "Nobody is waiting on you", params: [] },
    "overview.wait.empty.body": {
      text: "People who write and expect a reply appear here after each check, oldest first.",
      params: [],
    },
    "overview.plan.pick": { text: "Pochi’s pick", params: [] },
    "overview.plan.quiet.title": { text: "No plan today", params: [] },
    "overview.plan.quiet.body": {
      text: "When old mail piles up again, I put steps here, biggest first.",
      params: [],
    },
    "overview.plan.rest.title": { text: "Nothing else in the plan", params: [] },
    "overview.plan.rest.body": {
      text: "New steps land here after each check, biggest first.",
      params: [],
    },
    "overview.next.title": { text: "When the read ends", params: [] },
    "overview.next.now": { text: "now", params: [] },
    "overview.next.plan.title": { text: "Your plan lands here", params: [] },
    "overview.next.plan.body": { text: "A few steps, biggest first, one act each", params: [] },
    "overview.next.waiting.title": { text: "Everyone waiting on you", params: [] },
    "overview.next.waiting.body": { text: "Oldest first, across accounts", params: [] },
    "overview.next.documents.title": { text: "Documents to save", params: [] },
    "overview.next.documents.body": { text: "Each kind to its folder", params: [] },
  },
  fr: {
    "overview.mast.paused.title": {
      text: "En pause à {read, number} sur {total, number}.",
      params: ["read", "total"],
    },
    "overview.mast.paused.unknown": {
      text: "En pause après {read, plural, one {# email} other {# emails}}.",
      params: ["read"],
    },
    "overview.mast.paused.detail": {
      text: "Je garde ce que j’ai lu. Reprenez quand vous voulez.",
      params: [],
    },
    "overview.mast.paused.action": { text: "Reprendre", params: [] },
    "overview.mast.offline.title": {
      text: "Pas de connexion : je ne peux pas chercher de nouveaux emails.",
      params: [],
    },
    "overview.mast.offline.detail": {
      text: "Tout ce qui suit date de la dernière vérification.",
      params: [],
    },
    "overview.mast.signedOut.title": {
      text: "{name} est déconnecté, je ne peux pas le lire.",
      params: ["name"],
    },
    "overview.mast.signedOut.detail": {
      text: "Ses chiffres datent de la dernière vérification. Rien n’est perdu.",
      params: [],
    },
    "overview.mast.signedOut.action": { text: "Se reconnecter", params: [] },
    "overview.glance.title": { text: "En un coup d’œil", params: [] },
    "overview.glance.new": { text: "nouveaux depuis la dernière vérification", params: [] },
    "overview.glance.people": {
      text: "{count, plural, one {# d’une personne} other {# de personnes}}",
      params: ["count"],
    },
    "overview.glance.sorted": {
      text: "{count, plural, one {email trié} other {emails triés}}",
      params: ["count"],
    },
    "overview.glance.waiting": {
      text: "{count, plural, one {personne vous attend} other {personnes vous attendent}}",
      params: ["count"],
    },
    "overview.glance.canGo": { text: "peuvent partir", params: [] },
    "overview.glance.documents": {
      text: "{count, plural, one {document à enregistrer} other {documents à enregistrer}}",
      params: ["count"],
    },
    "overview.wait.title": { text: "Ils attendent votre réponse", params: [] },
    "overview.wait.all": { text: "Tout voir ({count, number})", params: ["count"] },
    "overview.wait.empty.title": { text: "Personne n’attend votre réponse", params: [] },
    "overview.wait.empty.body": {
      text: "Les personnes qui écrivent et attendent une réponse s’affichent ici après chaque vérification, les plus anciennes d’abord.",
      params: [],
    },
    "overview.plan.pick": { text: "Le choix de Pochi", params: [] },
    "overview.plan.quiet.title": { text: "Pas de plan aujourd’hui", params: [] },
    "overview.plan.quiet.body": {
      text: "Quand les vieux emails s’accumulent, j’ajoute ici des étapes, les plus grosses d’abord.",
      params: [],
    },
    "overview.plan.rest.title": { text: "Rien d’autre dans le plan", params: [] },
    "overview.plan.rest.body": {
      text: "Les nouvelles étapes arrivent ici après chaque vérification, les plus grosses d’abord.",
      params: [],
    },
    "overview.next.title": { text: "À la fin de la lecture", params: [] },
    "overview.next.now": { text: "en cours", params: [] },
    "overview.next.plan.title": { text: "Votre plan arrive ici", params: [] },
    "overview.next.plan.body": {
      text: "Quelques étapes, les plus grosses d’abord, un geste chacune",
      params: [],
    },
    "overview.next.waiting.title": { text: "Tous ceux qui vous attendent", params: [] },
    "overview.next.waiting.body": {
      text: "Les plus anciens d’abord, sur tous les comptes",
      params: [],
    },
    "overview.next.documents.title": { text: "Les documents à enregistrer", params: [] },
    "overview.next.documents.body": { text: "Chaque type dans son dossier", params: [] },
  },
  ja: {
    "overview.mast.paused.title": {
      text: "{total, number}件中{read, number}件で一時停止しています。",
      params: ["read", "total"],
    },
    "overview.mast.paused.unknown": {
      text: "{read, plural, other {#件}}読んだところで一時停止しています。",
      params: ["read"],
    },
    "overview.mast.paused.detail": {
      text: "読んだ内容はそのまま残ります。好きなときに続けてください。",
      params: [],
    },
    "overview.mast.paused.action": { text: "続ける", params: [] },
    "overview.mast.offline.title": {
      text: "接続がないため、新しいメールを確認できません。",
      params: [],
    },
    "overview.mast.offline.detail": {
      text: "以下はすべて前回の確認時点のものです。",
      params: [],
    },
    "overview.mast.signedOut.title": {
      text: "{name}がログアウトしたため、読み込めません。",
      params: ["name"],
    },
    "overview.mast.signedOut.detail": {
      text: "数値は前回の確認時点のものです。何も失われていません。",
      params: [],
    },
    "overview.mast.signedOut.action": { text: "もう一度ログイン", params: [] },
    "overview.glance.title": { text: "ひと目で", params: [] },
    "overview.glance.new": { text: "前回の確認からの新着", params: [] },
    "overview.glance.people": {
      text: "{count, plural, other {#件は人から}}",
      params: ["count"],
    },
    "overview.glance.sorted": {
      text: "{count, plural, other {件を仕分け済み}}",
      params: ["count"],
    },
    "overview.glance.waiting": {
      text: "{count, plural, other {人があなたの返信待ち}}",
      params: ["count"],
    },
    "overview.glance.canGo": { text: "削減できる容量", params: [] },
    "overview.glance.documents": {
      text: "{count, plural, other {件の保存する書類}}",
      params: ["count"],
    },
    "overview.wait.title": { text: "返信待ち", params: [] },
    "overview.wait.all": { text: "{count, number}件すべて見る", params: ["count"] },
    "overview.wait.empty.title": { text: "返信を待っている人はいません", params: [] },
    "overview.wait.empty.body": {
      text: "返信を待っている人は、確認のたびに古い順でここに表示されます。",
      params: [],
    },
    "overview.plan.pick": { text: "Pochiのおすすめ", params: [] },
    "overview.plan.quiet.title": { text: "今日のプランはありません", params: [] },
    "overview.plan.quiet.body": {
      text: "古いメールがまたたまったら、大きいものから順にここへ手順を置きます。",
      params: [],
    },
    "overview.plan.rest.title": { text: "プランにほかの手順はありません", params: [] },
    "overview.plan.rest.body": {
      text: "新しい手順は確認のたびに、大きいものから順にここに届きます。",
      params: [],
    },
    "overview.next.title": { text: "読み終わったら", params: [] },
    "overview.next.now": { text: "進行中", params: [] },
    "overview.next.plan.title": { text: "プランがここに届きます", params: [] },
    "overview.next.plan.body": {
      text: "大きいものから順に、それぞれひとつの操作で",
      params: [],
    },
    "overview.next.waiting.title": { text: "返信を待っているすべての人", params: [] },
    "overview.next.waiting.body": { text: "古い順に、すべてのアカウントから", params: [] },
    "overview.next.documents.title": { text: "保存する書類", params: [] },
    "overview.next.documents.body": { text: "種類ごとにそれぞれのフォルダーへ", params: [] },
  },
} as const;
