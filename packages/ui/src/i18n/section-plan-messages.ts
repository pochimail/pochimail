export const sectionPlanMessages = {
  en: {
    "section.panel.close": { text: "Close", params: [] },
    "section.panel.decide": { text: "What to do with this sender", params: [] },
    "section.panel.gmail": { text: "Open in Gmail", params: [] },
    "section.panel.gmailFailed": { text: "I couldn’t open Gmail.", params: [] },
    "section.panel.weekly": { text: "Emails per week, last 6 months", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {This week} one {# week ago} other {# weeks ago}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "I protect some of this sender’s emails: someone waiting, a deadline, a star or a file you kept. Picking it acts on all {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "section.protected.pick": { text: "Pick it anyway", params: [] },
    "section.plan.label": { text: "Your plan", params: [] },
    "section.plan.failed": { text: "I couldn’t count this plan, so nothing runs yet.", params: [] },
    "section.plan.senders": {
      text: "{count, plural, one {# sender} other {# senders}}",
      params: ["count"],
    },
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
    "section.done.left": {
      text: "{count, plural, one {# email} other {# emails}} left alone: protected or not changed.",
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
    "section.sender.queued": {
      text: "I’ll add {count, plural, one {# email} other {# emails}} to the topic when the connection is back.",
      params: ["count"],
    },
  },
  fr: {
    "section.panel.close": { text: "Fermer", params: [] },
    "section.panel.decide": { text: "Que faire de cet expéditeur", params: [] },
    "section.panel.gmail": { text: "Ouvrir dans Gmail", params: [] },
    "section.panel.gmailFailed": { text: "Je n’ai pas pu ouvrir Gmail.", params: [] },
    "section.panel.weekly": { text: "Emails par semaine, 6 derniers mois", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {Cette semaine} one {Il y a # semaine} other {Il y a # semaines}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "Je protège certains emails de cet expéditeur : quelqu’un attend, une échéance, une étoile ou un fichier gardé. Le choisir agit sur {count, plural, one {son # email} other {ses # emails}}.",
      params: ["count"],
    },
    "section.protected.pick": { text: "Le choisir quand même", params: [] },
    "section.plan.label": { text: "Votre plan", params: [] },
    "section.plan.failed": {
      text: "Je n’ai pas pu compter ce plan, donc rien ne se lance encore.",
      params: [],
    },
    "section.plan.senders": {
      text: "{count, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count"],
    },
    "section.plan.frees": { text: "libère {size}", params: ["size"] },
    "section.plan.moving": {
      text: "{moved, number} emails déplacés sur {total, number}…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "Progression", params: [] },
    "section.done": {
      text: "Fait : {moved, plural, one {# email déplacé} other {# emails déplacés}}{unsubscribed, plural, =0 {} one {, désabonné de # expéditeur} other {, désabonné de # expéditeurs}}.",
      params: ["moved", "unsubscribed"],
    },
    "section.done.left": {
      text: "{count, plural, one {# email laissé} other {# emails laissés}} tel quel : protégé ou non modifié.",
      params: ["count"],
    },
    "section.undo": { text: "Annuler", params: [] },
    "section.undone": {
      text: "Annulé : {moved, plural, one {# email est revenu à sa place} other {# emails sont revenus à leur place}}.{unsubscribed, plural, =0 {} one { Vous restez désabonné de # expéditeur.} other { Vous restez désabonné de # expéditeurs.}}",
      params: ["moved", "unsubscribed"],
    },
    "section.undo.partly": {
      text: "Je n’ai pas pu tout annuler. Activité montre ce qui a changé.",
      params: [],
    },
    "section.sender.none": {
      text: "J’ai laissé les emails de cet expéditeur tels quels : ils sont protégés.",
      params: [],
    },
    "section.sender.queued": {
      text: "J’ajouterai {count, plural, one {# email} other {# emails}} au sujet dès que la connexion reviendra.",
      params: ["count"],
    },
  },
  ja: {
    "section.panel.close": { text: "閉じる", params: [] },
    "section.panel.decide": { text: "この送信者をどうするか", params: [] },
    "section.panel.gmail": { text: "Gmailで開く", params: [] },
    "section.panel.gmailFailed": { text: "Gmailを開けませんでした。", params: [] },
    "section.panel.weekly": { text: "週ごとのメール、過去6か月", params: [] },
    "section.panel.weeksAgo": {
      text: "{count, plural, =0 {今週} other {#週間前}}",
      params: ["count"],
    },
    "section.protected.confirm": {
      text: "この送信者のメールの一部は保護しています（返信待ち、期限、スター、保存したファイル）。選ぶと{count, number}件すべてに適用されます。",
      params: ["count"],
    },
    "section.protected.pick": { text: "それでも選ぶ", params: [] },
    "section.plan.label": { text: "プラン", params: [] },
    "section.plan.failed": {
      text: "このプランを数えられなかったため、まだ何も実行しません。",
      params: [],
    },
    "section.plan.senders": { text: "{count, number}人の送信者", params: ["count"] },
    "section.plan.frees": { text: "{size}の空き", params: ["size"] },
    "section.plan.moving": {
      text: "{total, number}件中{moved, number}件を移動中…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "進行状況", params: [] },
    "section.done": {
      text: "完了：{moved, number}件を移動しました{unsubscribed, plural, =0 {} other {、#人の配信を停止しました}}。",
      params: ["moved", "unsubscribed"],
    },
    "section.done.left": {
      text: "{count, number}件はそのままです：保護されているか変更できませんでした。",
      params: ["count"],
    },
    "section.undo": { text: "元に戻す", params: [] },
    "section.undone": {
      text: "元に戻しました：{moved, number}件は元の場所にあります。{unsubscribed, plural, =0 {} other {#人の送信者の配信停止はそのままです。}}",
      params: ["moved", "unsubscribed"],
    },
    "section.undo.partly": {
      text: "すべては元に戻せませんでした。変更内容はアクティビティで確認できます。",
      params: [],
    },
    "section.sender.none": {
      text: "この送信者のメールは保護されているため、そのままにしました。",
      params: [],
    },
    "section.sender.queued": {
      text: "接続が戻ったら{count, number}件のメールをトピックに追加します。",
      params: ["count"],
    },
  },
} as const;
