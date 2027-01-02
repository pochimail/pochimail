export const sectionPlanMessages = {
  en: {
    "section.panel.decide": { text: "What to do with this sender", params: [] },
    "section.panel.unkeep": { text: "Stop keeping", params: [] },
    "section.panel.unkept": { text: "{name} is no longer kept.", params: ["name"] },
    "email.open": { text: "Open email", params: [] },
    "email.openFailed": { text: "I couldn’t open that email.", params: [] },
    "email.all": { text: "All emails", params: [] },
    "email.all.empty": { text: "No emails from this company.", params: [] },
    "email.all.error": { text: "I couldn’t read these emails.", params: [] },
    "email.noSubject": { text: "(no subject)", params: [] },
    "section.panel.weekly": { text: "Emails per week, last 6 months", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {This week} one {# week ago} other {# weeks ago}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "Includes protected emails. This selects all {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "section.protected.pick": { text: "Pick it anyway", params: [] },
    "section.plan.label": { text: "Your plan", params: [] },
    "section.plan.failed": { text: "I couldn’t count this plan, so nothing runs yet.", params: [] },
    "section.plan.frees": { text: "frees {size}", params: ["size"] },
    "section.plan.moving": {
      text: "Moving {moved, number} of {total, number} emails…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "Progress", params: [] },
    "section.done": {
      text: "Done: {moved, plural, one {# email} other {# emails}} moved{unsubscribed, plural, =0 {} one {, # sender unsubscribed} other {, # senders unsubscribed}}.",
      params: ["moved", "unsubscribed"],
    },
    "section.done.nothing": { text: "Done. Nothing changed.", params: [] },
    "section.done.kept": {
      text: "{count, plural, one {# sender kept. Its email stays where it is.} other {# senders kept. Their email stays where it is.}}",
      params: ["count"],
    },
    "section.done.notUnsubscribed": {
      text: "{more, plural, =0 {Not unsubscribed from: {names}.} other {Not unsubscribed from: {names} and # more.}}",
      params: ["names", "more"],
    },
    "section.done.left": {
      text: "{count, plural, one {# email} other {# emails}} left alone: protected or not changed.",
      params: ["count"],
    },
    "section.done.waiting": {
      text: "{count, plural, one {# email is waiting} other {# emails are waiting}} to move. They move when you’re back online. Activity shows them.",
      params: ["count"],
    },
    "section.undo": { text: "Undo", params: [] },
    "section.undone": {
      text: "Undone: {moved, plural, one {# email is back where it was} other {# emails are back where they were}}.{unsubscribed, plural, =0 {} one { You stay unsubscribed from # sender.} other { You stay unsubscribed from # senders.}}",
      params: ["moved", "unsubscribed"],
    },
    "section.undo.partly": {
      text: "I couldn’t undo all of it. Activity shows what changed.",
      params: [],
    },
    "section.sender.none": {
      text: "I left this sender’s emails alone: they are protected.",
      params: [],
    },
    "section.folders.title": { text: "Use folders for labels?", params: [] },
    "section.folders.body": {
      text: "This mail server has no labels. I’d make folders under Pochimail/ and move Inbox and Archive mail into them. Your other mail apps show them too.",
      params: [],
    },
    "section.folders.later": { text: "You can change this in Settings.", params: [] },
    "section.folders.allow": { text: "Use folders", params: [] },
    "section.folders.refuse": { text: "No folders", params: [] },
    "section.sender.labelOff": {
      text: "Labels are off for this account. You can turn them on in Settings.",
      params: [],
    },
    "section.sender.queued": {
      text: "I’ll add {count, plural, one {# email} other {# emails}} to the topic when the connection is back.",
      params: ["count"],
    },
  },
  fr: {
    "section.panel.decide": { text: "Que faire de cet expéditeur", params: [] },
    "section.panel.unkeep": { text: "Ne plus conserver", params: [] },
    "section.panel.unkept": { text: "{name} n’est plus conservé.", params: ["name"] },
    "email.open": { text: "Ouvrir l’email", params: [] },
    "email.openFailed": { text: "Je n’ai pas pu ouvrir cet email.", params: [] },
    "email.all": { text: "Tous les emails", params: [] },
    "email.all.empty": { text: "Aucun email de cette entreprise.", params: [] },
    "email.all.error": { text: "Je n’ai pas pu lire ces emails.", params: [] },
    "email.noSubject": { text: "(sans objet)", params: [] },
    "section.panel.weekly": { text: "E-mails par semaine sur 6 mois", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {Cette semaine} one {Il y a # semaine} other {Il y a # semaines}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "La sélection contient des e-mails protégés : {count, plural, one {# e-mail sera sélectionné} other {# e-mails seront sélectionnés}}.",
      params: ["count"],
    },
    "section.protected.pick": { text: "Sélectionner quand même", params: [] },
    "section.plan.label": { text: "Votre plan", params: [] },
    "section.plan.failed": {
      text: "Je n’ai pas pu calculer ce plan, donc rien n’est lancé.",
      params: [],
    },
    "section.plan.frees": { text: "libère {size}", params: ["size"] },
    "section.plan.moving": {
      text: "Déplacement des e-mails : {moved, number} sur {total, number}…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "Progression", params: [] },
    "section.done": {
      text: "Terminé : {moved, plural, one {# e-mail déplacé} other {# e-mails déplacés}}{unsubscribed, plural, =0 {} one {, désabonnement de # expéditeur} other {, désabonnement de # expéditeurs}}.",
      params: ["moved", "unsubscribed"],
    },
    "section.done.nothing": { text: "Terminé. Rien n’a changé.", params: [] },
    "section.done.kept": {
      text: "{count, plural, one {# expéditeur conservé. Ses e-mails restent à leur place.} other {# expéditeurs conservés. Leurs e-mails restent à leur place.}}",
      params: ["count"],
    },
    "section.done.notUnsubscribed": {
      text: "{more, plural, =0 {Pas désabonné de : {names}.} other {Pas désabonné de : {names} et # de plus.}}",
      params: ["names", "more"],
    },
    "section.done.left": {
      text: "{count, plural, one {# e-mail laissé en place : protégé ou non modifié.} other {# e-mails laissés en place : protégés ou non modifiés.}}",
      params: ["count"],
    },
    "section.done.waiting": {
      text: "{count, plural, one {# e-mail attend d’être déplacé} other {# e-mails attendent d’être déplacés}}. Le déplacement se fera au retour de la connexion. Activité l’affiche.",
      params: ["count"],
    },
    "section.undo": { text: "Annuler", params: [] },
    "section.undone": {
      text: "Action annulée : {moved, plural, one {# e-mail est revenu à sa place} other {# e-mails sont revenus à leur place}}.{unsubscribed, plural, =0 {} one { Vous restez désabonné de # expéditeur.} other { Vous restez désabonné de # expéditeurs.}}",
      params: ["moved", "unsubscribed"],
    },
    "section.undo.partly": {
      text: "Je n’ai pas pu tout annuler. L’activité indique ce qui a changé.",
      params: [],
    },
    "section.sender.none": {
      text: "Les e-mails de cet expéditeur sont protégés, je n’y ai pas touché.",
      params: [],
    },
    "section.folders.title": { text: "Utiliser des dossiers comme libellés ?", params: [] },
    "section.folders.body": {
      text: "Ce serveur de messagerie n’a pas de libellés. Je créerais des dossiers sous Pochimail/ et j’y déplacerais les e-mails de la boîte de réception et des archives. Vos autres applications de messagerie les affichent aussi.",
      params: [],
    },
    "section.folders.later": { text: "Vous pourrez changer cela dans les réglages.", params: [] },
    "section.folders.allow": { text: "Utiliser des dossiers", params: [] },
    "section.folders.refuse": { text: "Pas de dossiers", params: [] },
    "section.sender.labelOff": {
      text: "Les libellés sont désactivés pour ce compte. Vous pouvez les activer dans les réglages.",
      params: [],
    },
    "section.sender.queued": {
      text: "J’ajouterai {count, plural, one {# e-mail} other {# e-mails}} au sujet au retour de la connexion.",
      params: ["count"],
    },
  },
  ja: {
    "section.panel.decide": { text: "この送信元の扱い", params: [] },
    "section.panel.unkeep": { text: "「残す」を解除", params: [] },
    "section.panel.unkept": { text: "{name} の「残す」を解除しました。", params: ["name"] },
    "email.open": { text: "メールを開く", params: [] },
    "email.openFailed": { text: "このメールを開けませんでした。", params: [] },
    "email.all": { text: "すべてのメール", params: [] },
    "email.all.empty": { text: "この会社からのメールはありません。", params: [] },
    "email.all.error": { text: "メールを読み込めませんでした。", params: [] },
    "email.noSubject": { text: "（件名なし）", params: [] },
    "section.panel.weekly": { text: "週ごとのメール数（過去6か月）", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {今週} other {#週間前}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "保護中のメールが含まれています。{count, number}件すべてが選択されます。",
      params: ["count"],
    },
    "section.protected.pick": { text: "それでも選択", params: [] },
    "section.plan.label": { text: "プラン", params: [] },
    "section.plan.failed": {
      text: "プランの件数を集計できなかったため、まだ何も実行していません。",
      params: [],
    },
    "section.plan.frees": { text: "{size}の空き容量", params: ["size"] },
    "section.plan.moving": {
      text: "{total, number}件中{moved, number}件のメールを移動中…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "進行状況", params: [] },
    "section.done": {
      text: "完了：{moved, number}件のメールを移動しました{unsubscribed, plural, =0 {} other {（#件の送信元の配信を停止）}}。",
      params: ["moved", "unsubscribed"],
    },
    "section.done.nothing": { text: "完了しました。変更はありません。", params: [] },
    "section.done.kept": {
      text: "{count, number}件の送信元を残しました。メールはそのままです。",
      params: ["count"],
    },
    "section.done.notUnsubscribed": {
      text: "{more, plural, =0 {配信停止できませんでした: {names}} other {配信停止できませんでした: {names} ほか#件}}",
      params: ["names", "more"],
    },
    "section.done.left": {
      text: "{count, number}件は保護中または変更できないため、そのままです。",
      params: ["count"],
    },
    "section.done.waiting": {
      text: "{count, plural, other {#件}}のメールが移動待ちです。オンラインに戻ると移動します。アクティビティで確認できます。",
      params: ["count"],
    },
    "section.undo": { text: "元に戻す", params: [] },
    "section.undone": {
      text: "元に戻しました：{moved, number}件は元の場所にあります。{unsubscribed, plural, =0 {} other {#件の送信元の配信停止はそのままです。}}",
      params: ["moved", "unsubscribed"],
    },
    "section.undo.partly": {
      text: "すべては元に戻せませんでした。変更内容はアクティビティで確認できます。",
      params: [],
    },
    "section.sender.none": {
      text: "この送信元のメールは保護されているため、そのままにしました。",
      params: [],
    },
    "section.folders.title": { text: "ラベルの代わりにフォルダを使いますか？", params: [] },
    "section.folders.body": {
      text: "このメールサーバーにはラベルがありません。Pochimail/ の下にフォルダを作り、受信トレイとアーカイブのメールを移動します。ほかのメールアプリにもこのフォルダが表示されます。",
      params: [],
    },
    "section.folders.later": { text: "これは設定で変更できます。", params: [] },
    "section.folders.allow": { text: "フォルダを使う", params: [] },
    "section.folders.refuse": { text: "使わない", params: [] },
    "section.sender.labelOff": {
      text: "このアカウントではラベルがオフです。設定でオンにできます。",
      params: [],
    },
    "section.sender.queued": {
      text: "接続が戻ったら{count, number}件のメールをトピックに追加します。",
      params: ["count"],
    },
  },
} as const;
