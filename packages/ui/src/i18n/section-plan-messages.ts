/** Cleanup section copy per locale: the sender panel, the one-by-one stack, the plan, its confirmation and what it did. Plain objects, so the catalogs can spread it in. */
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
    "section.plan.review": { text: "Review and confirm", params: [] },
    "section.plan.confirm": { text: "Confirm", params: [] },
    "section.confirm.unsubscribe": {
      text: "Unsubscribe from {count, plural, one {# sender} other {# senders}}.",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "Archive {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}}: they leave your inbox and stay in your Archive.",
      params: ["count", "senders"],
    },
    "section.confirm.trash": {
      text: "Move {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}} to the Trash.",
      params: ["count", "senders"],
    },
    "section.confirm.frees": { text: "This frees {size}.", params: ["size"] },
    "section.confirm.keep": {
      text: "Keep {count, plural, one {# sender} other {# senders}} and stop suggesting them.",
      params: ["count"],
    },
    "section.done": {
      text: "Done: {moved, plural, one {# email} other {# emails}} moved{unsubscribed, plural, =0 {} one {, # sender unsubscribed} other {, # senders unsubscribed}}.",
      params: ["moved", "unsubscribed"],
    },
    "section.done.left": {
      text: "{count, plural, one {# email} other {# emails}} left alone: protected or not changed.",
      params: ["count"],
    },
    "section.undo": { text: "Undo", params: [] },
    "section.stack.label": { text: "One sender at a time", params: [] },
    "section.stack.progress": {
      text: "{decided, number} of {count, number} decided",
      params: ["decided", "count"],
    },
    "section.stack.done": { text: "Back to the list", params: [] },
    "section.stack.empty": { text: "No sender left to decide.", params: [] },
    "section.stack.keys": {
      text: "E archive · U unsubscribe · # Trash · J skip · K back · Z undo · nothing moves until you confirm",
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
    "section.plan.review": { text: "Vérifier et confirmer", params: [] },
    "section.plan.confirm": { text: "Confirmer", params: [] },
    "section.confirm.unsubscribe": {
      text: "Se désabonner de {count, plural, one {# expéditeur} other {# expéditeurs}}.",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "Archiver {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}} : ils quittent votre boîte de réception et restent dans vos archives.",
      params: ["count", "senders"],
    },
    "section.confirm.trash": {
      text: "Mettre à la corbeille {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}}.",
      params: ["count", "senders"],
    },
    "section.confirm.frees": { text: "Cela libère {size}.", params: ["size"] },
    "section.confirm.keep": {
      text: "Conserver {count, plural, one {# expéditeur} other {# expéditeurs}} et ne plus les suggérer.",
      params: ["count"],
    },
    "section.done": {
      text: "Fait : {moved, plural, one {# email déplacé} other {# emails déplacés}}{unsubscribed, plural, =0 {} one {, désabonné de # expéditeur} other {, désabonné de # expéditeurs}}.",
      params: ["moved", "unsubscribed"],
    },
    "section.done.left": {
      text: "{count, plural, one {# email laissé} other {# emails laissés}} tel quel : protégé ou non modifié.",
      params: ["count"],
    },
    "section.undo": { text: "Annuler", params: [] },
    "section.stack.label": { text: "Un expéditeur à la fois", params: [] },
    "section.stack.progress": {
      text: "{decided, number} sur {count, number} décidés",
      params: ["decided", "count"],
    },
    "section.stack.done": { text: "Retour à la liste", params: [] },
    "section.stack.empty": { text: "Plus aucun expéditeur à décider.", params: [] },
    "section.stack.keys": {
      text: "E archiver · U se désabonner · # corbeille · J passer · K revenir · Z annuler · rien ne bouge avant votre confirmation",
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
    "section.plan.senders": { text: "{count, number}人の送信者", params: ["count"] },
    "section.plan.frees": { text: "{size}の空き", params: ["size"] },
    "section.plan.moving": {
      text: "{total, number}件中{moved, number}件を移動中…",
      params: ["moved", "total"],
    },
    "section.plan.progress": { text: "進行状況", params: [] },
    "section.plan.review": { text: "確認して実行", params: [] },
    "section.plan.confirm": { text: "実行", params: [] },
    "section.confirm.unsubscribe": {
      text: "{count, number}人の送信者の配信を停止します。",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "{senders, number}人の送信者の{count, number}件のメールをアーカイブします。受信トレイからはなくなり、アーカイブに残ります。",
      params: ["count", "senders"],
    },
    "section.confirm.trash": {
      text: "{senders, number}人の送信者の{count, number}件のメールをゴミ箱へ移します。",
      params: ["count", "senders"],
    },
    "section.confirm.frees": { text: "{size}の空きができます。", params: ["size"] },
    "section.confirm.keep": {
      text: "{count, number}人の送信者を残し、今後は提案しません。",
      params: ["count"],
    },
    "section.done": {
      text: "完了：{moved, number}件を移動しました{unsubscribed, plural, =0 {} other {、#人の配信を停止しました}}。",
      params: ["moved", "unsubscribed"],
    },
    "section.done.left": {
      text: "{count, number}件はそのままです：保護されているか変更できませんでした。",
      params: ["count"],
    },
    "section.undo": { text: "元に戻す", params: [] },
    "section.stack.label": { text: "1人ずつ", params: [] },
    "section.stack.progress": {
      text: "{count, number}人中{decided, number}人を決定",
      params: ["decided", "count"],
    },
    "section.stack.done": { text: "リストに戻る", params: [] },
    "section.stack.empty": { text: "決める送信者は残っていません。", params: [] },
    "section.stack.keys": {
      text: "E アーカイブ · U 配信停止 · # ゴミ箱 · J スキップ · K 戻る · Z 元に戻す · 実行するまで何も動きません",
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
