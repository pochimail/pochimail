/** Review list copy per locale: the emails of one type, the actions on them, and the confirmations. Plain objects, so the catalogs can spread it in. */
export const reviewListMessages = {
  en: {
    "review.action.move": { text: "Move to…", params: [] },
    "review.done.move": {
      text: "Moved {count, plural, one {# email} other {# emails}}. Their senders’ next emails follow.",
      params: ["count"],
    },
    "review.list.loading": { text: "Loading your emails", params: [] },
    "review.list.error.title": { text: "I could not load these emails.", params: [] },
    "review.list.intro": {
      text: "{count, plural, one {# email} other {# emails}}. Nothing is picked for you: choose what to clean, then confirm.",
      params: ["count"],
    },
    "review.list.people": {
      text: "{count, plural, one {# email} other {# emails}} from people. I never touch these, so there is nothing to pick.",
      params: ["count"],
    },
    "review.list.offline.title": { text: "Needs a connection", params: [] },
    "review.list.offline.body": {
      text: "Pochimail reads subjects from your provider when you ask, and keeps none. Connect to the internet to see these {count, plural, one {# email} other {# emails}}.",
      params: ["count"],
    },
    "review.list.noSubject": { text: "(No subject)", params: [] },
    "review.list.selectAll": { text: "Pick all I may clean", params: [] },
    "review.list.clear": { text: "Clear picks", params: [] },
    "review.list.picked": { text: "{count, number} picked", params: ["count"] },
    "review.list.more": { text: "Show more", params: [] },
    "review.row.suspicious": { text: "Suspicious", params: [] },
    "review.row.protected": { text: "Protected", params: [] },
    "review.row.archived": { text: "Archived", params: [] },
    "review.action.archive": { text: "Archive", params: [] },
    "review.action.trash": { text: "Move to Trash", params: [] },
    "review.action.label": { text: "Add to a topic", params: [] },
    "review.label.none": { text: "No topics yet", params: [] },
    "review.confirm.trash.title": {
      text: "Move {count, plural, one {# email} other {# emails}} to the Trash?",
      params: ["count"],
    },
    "review.confirm.trash.body": {
      text: "Nothing is deleted without your OK. Deleted emails go to the Trash, and you can undo.",
      params: [],
    },
    "review.confirm.trash.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "review.confirm.trash.free": { text: "to free", params: [] },
    "review.confirm.trash.undoNote": {
      text: "Undo it from Activity while your provider keeps the Trash.",
      params: [],
    },
    "review.row.kept": { text: "Kept", params: [] },
    "review.action.unsubscribe": { text: "Unsubscribe", params: [] },
    "review.action.keep": { text: "Keep these senders", params: [] },
    "review.confirm.unsubscribe.title": {
      text: "Unsubscribe from {count, plural, one {# email’s sender} other {the senders of # emails}}?",
      params: ["count"],
    },
    "review.confirm.unsubscribe.body": {
      text: "I send each sender a one-click request. They learn your address is active. Senders you keep are skipped.",
      params: [],
    },
    "review.confirm.unsubscribe.final": { text: "This can’t be undone.", params: [] },
    "review.done.unsubscribe": {
      text: "Unsubscribed from {count, plural, one {# email’s sender} other {the senders of # emails}}",
      params: ["count"],
    },
    "review.done.keep": {
      text: "Kept {count, plural, one {# sender} other {# senders}}. I won’t suggest them again.",
      params: ["count"],
    },
    "review.confirm.cancel": { text: "Cancel", params: [] },
    "review.done.archive": {
      text: "Archived {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "review.done.trash": {
      text: "Moved {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["count"],
    },
    "review.done.label": {
      text: "Added {count, plural, one {# email} other {# emails}} to the topic",
      params: ["count"],
    },
    "review.done.partial": {
      text: "{refused, number} left alone, {failed, number} could not be changed.",
      params: ["refused", "failed"],
    },
    "review.done.none": {
      text: "I left these emails alone: they are protected or need your approval.",
      params: [],
    },
    "review.failed": { text: "I couldn’t do that. Nothing was lost.", params: [] },
  },
  fr: {
    "review.action.move": { text: "Déplacer vers…", params: [] },
    "review.done.move": {
      text: "{count, plural, one {# email déplacé} other {# emails déplacés}}. Les prochains emails de leurs expéditeurs suivront.",
      params: ["count"],
    },
    "review.list.loading": { text: "Chargement de vos emails", params: [] },
    "review.list.error.title": { text: "Je n’ai pas pu charger ces emails.", params: [] },
    "review.list.intro": {
      text: "{count, plural, one {# email} other {# emails}}. Rien n’est coché pour vous : choisissez quoi nettoyer, puis confirmez.",
      params: ["count"],
    },
    "review.list.people": {
      text: "{count, plural, one {# email} other {# emails}} de personnes. Je n’y touche jamais, il n’y a donc rien à choisir.",
      params: ["count"],
    },
    "review.list.offline.title": { text: "Connexion nécessaire", params: [] },
    "review.list.offline.body": {
      text: "Pochimail lit les objets chez votre fournisseur à votre demande, et n’en garde aucun. Connectez-vous à internet pour voir {count, plural, one {cet email} other {ces # emails}}.",
      params: ["count"],
    },
    "review.list.noSubject": { text: "(Sans objet)", params: [] },
    "review.list.selectAll": { text: "Cocher tout ce que je peux nettoyer", params: [] },
    "review.list.clear": { text: "Tout décocher", params: [] },
    "review.list.picked": {
      text: "{count, plural, one {# choisi} other {# choisis}}",
      params: ["count"],
    },
    "review.list.more": { text: "Afficher plus", params: [] },
    "review.row.suspicious": { text: "Suspect", params: [] },
    "review.row.protected": { text: "Protégé", params: [] },
    "review.row.archived": { text: "Archivé", params: [] },
    "review.action.archive": { text: "Archiver", params: [] },
    "review.action.trash": { text: "Mettre à la corbeille", params: [] },
    "review.action.label": { text: "Ajouter à un sujet", params: [] },
    "review.label.none": { text: "Aucun sujet pour l’instant", params: [] },
    "review.confirm.trash.title": {
      text: "Mettre {count, plural, one {# email} other {# emails}} à la corbeille ?",
      params: ["count"],
    },
    "review.confirm.trash.body": {
      text: "Rien n’est supprimé sans votre accord. Les emails supprimés vont à la corbeille, et vous pouvez annuler.",
      params: [],
    },
    "review.confirm.trash.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "review.confirm.trash.free": { text: "à libérer", params: [] },
    "review.confirm.trash.undoNote": {
      text: "Annulez depuis Activité tant que votre fournisseur garde la corbeille.",
      params: [],
    },
    "review.row.kept": { text: "Conservé", params: [] },
    "review.action.unsubscribe": { text: "Se désabonner", params: [] },
    "review.action.keep": { text: "Garder ces expéditeurs", params: [] },
    "review.confirm.unsubscribe.title": {
      text: "Se désabonner de {count, plural, one {l’expéditeur de # email} other {les expéditeurs de # emails}} ?",
      params: ["count"],
    },
    "review.confirm.unsubscribe.body": {
      text: "J’envoie à chaque expéditeur une demande en un clic. Il apprend que votre adresse est active. Les expéditeurs gardés sont ignorés.",
      params: [],
    },
    "review.confirm.unsubscribe.final": { text: "Impossible à annuler.", params: [] },
    "review.done.unsubscribe": {
      text: "Désabonné de {count, plural, one {l’expéditeur de # email} other {les expéditeurs de # emails}}",
      params: ["count"],
    },
    "review.done.keep": {
      text: "{count, plural, one {# expéditeur gardé} other {# expéditeurs gardés}}. Je ne les proposerai plus.",
      params: ["count"],
    },
    "review.confirm.cancel": { text: "Annuler", params: [] },
    "review.done.archive": {
      text: "{count, plural, one {# email archivé} other {# emails archivés}}",
      params: ["count"],
    },
    "review.done.trash": {
      text: "{count, plural, one {# email mis} other {# emails mis}} à la corbeille",
      params: ["count"],
    },
    "review.done.label": {
      text: "{count, plural, one {# email ajouté} other {# emails ajoutés}} au sujet",
      params: ["count"],
    },
    "review.done.partial": {
      text: "{refused, number} laissés tels quels, {failed, number} non modifiés.",
      params: ["refused", "failed"],
    },
    "review.done.none": {
      text: "J’ai laissé ces emails tels quels : ils sont protégés ou demandent votre accord.",
      params: [],
    },
    "review.failed": { text: "Je n’ai pas pu le faire. Rien n’a été perdu.", params: [] },
  },
  ja: {
    "review.action.move": { text: "移動先…", params: [] },
    "review.done.move": {
      text: "{count, plural, other {#件のメールを移動しました}}。送信元の今後のメールも同じように振り分けます。",
      params: ["count"],
    },
    "review.list.loading": { text: "メールを読み込み中", params: [] },
    "review.list.error.title": { text: "これらのメールを読み込めませんでした。", params: [] },
    "review.list.intro": {
      text: "{count, number} 件。自動で選ばれているものはありません。整理するものを選んで、確認してください。",
      params: ["count"],
    },
    "review.list.people": {
      text: "人からのメール {count, number} 件。これらには触れないので、選ぶものはありません。",
      params: ["count"],
    },
    "review.list.offline.title": { text: "接続が必要です", params: [] },
    "review.list.offline.body": {
      text: "Pochimailは、必要なときにプロバイダーから件名を読み取り、保存はしません。{count, number} 件を表示するにはインターネットに接続してください。",
      params: ["count"],
    },
    "review.list.noSubject": { text: "（件名なし）", params: [] },
    "review.list.selectAll": { text: "整理できるものをすべて選ぶ", params: [] },
    "review.list.clear": { text: "選択を解除", params: [] },
    "review.list.picked": { text: "{count, number} 件を選択", params: ["count"] },
    "review.list.more": { text: "さらに表示", params: [] },
    "review.row.suspicious": { text: "不審", params: [] },
    "review.row.protected": { text: "保護中", params: [] },
    "review.row.archived": { text: "アーカイブ済み", params: [] },
    "review.action.archive": { text: "アーカイブ", params: [] },
    "review.action.trash": { text: "ゴミ箱に移動", params: [] },
    "review.action.label": { text: "トピックに追加", params: [] },
    "review.label.none": { text: "トピックはまだありません", params: [] },
    "review.confirm.trash.title": {
      text: "{count, number} 件をゴミ箱に移動しますか？",
      params: ["count"],
    },
    "review.confirm.trash.body": {
      text: "ご承認なしに削除はしません。削除したメールはゴミ箱に入り、元に戻せます。",
      params: [],
    },
    "review.confirm.trash.emails": { text: "{count, plural, other {件}}", params: ["count"] },
    "review.confirm.trash.free": { text: "空き容量", params: [] },
    "review.confirm.trash.undoNote": {
      text: "プロバイダーがゴミ箱を保持している間は、アクティビティから元に戻せます。",
      params: [],
    },
    "review.row.kept": { text: "保持", params: [] },
    "review.action.unsubscribe": { text: "配信停止", params: [] },
    "review.action.keep": { text: "この送信元を残す", params: [] },
    "review.confirm.unsubscribe.title": {
      text: "{count, number} 件のメールの送信元の配信を停止しますか？",
      params: ["count"],
    },
    "review.confirm.unsubscribe.body": {
      text: "各送信元にワンクリックの依頼を送ります。あなたのアドレスが有効だと相手に伝わります。残す設定の送信元は除きます。",
      params: [],
    },
    "review.confirm.unsubscribe.final": { text: "元に戻せません。", params: [] },
    "review.done.unsubscribe": {
      text: "{count, number} 件のメールの送信元の配信を停止しました",
      params: ["count"],
    },
    "review.done.keep": {
      text: "{count, number} 件の送信元を残しました。今後は提案しません。",
      params: ["count"],
    },
    "review.confirm.cancel": { text: "キャンセル", params: [] },
    "review.done.archive": { text: "{count, number} 件をアーカイブしました", params: ["count"] },
    "review.done.trash": { text: "{count, number} 件をゴミ箱に移動しました", params: ["count"] },
    "review.done.label": { text: "{count, number} 件をトピックに追加しました", params: ["count"] },
    "review.done.partial": {
      text: "{refused, number} 件はそのまま、{failed, number} 件は変更できませんでした。",
      params: ["refused", "failed"],
    },
    "review.done.none": {
      text: "これらのメールはそのままにしました。保護されているか、承認が必要です。",
      params: [],
    },
    "review.failed": { text: "実行できませんでした。何も失われていません。", params: [] },
  },
} as const;
