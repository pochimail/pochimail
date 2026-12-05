/** Sender row and confirmation copy shared by the sections, per locale. Plain objects, so the catalogs can spread it in. */
export const reviewListMessages = {
  en: {
    "review.row.unknownSender": { text: "Unknown sender", params: [] },
    "review.list.more": { text: "Show more", params: [] },
    "review.row.suspicious": { text: "Suspicious", params: [] },
    "review.row.protected": { text: "Protected", params: [] },
    "review.row.emails": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "review.confirm.trash.undoNote": {
      text: "Undo it from Activity while your provider keeps the Trash.",
      params: [],
    },
    "review.row.kept": { text: "Kept", params: [] },
    "review.confirm.unsubscribe.final": { text: "This can’t be undone.", params: [] },
    "review.confirm.cancel": { text: "Cancel", params: [] },
    "review.failed": { text: "I couldn’t do that. Nothing was lost.", params: [] },
    "review.action.move": { text: "Move to…", params: [] },
    "review.done.move": {
      text: "Moved {count, plural, one {# email} other {# emails}}. Their senders’ next emails follow.",
      params: ["count"],
    },
    "review.action.label": { text: "Add to a topic", params: [] },
    "review.label.none": { text: "No topics yet", params: [] },
    "review.done.label": {
      text: "Added {count, plural, one {# email} other {# emails}} to the topic",
      params: ["count"],
    },
  },
  fr: {
    "review.row.unknownSender": { text: "Expéditeur inconnu", params: [] },
    "review.list.more": { text: "Afficher plus", params: [] },
    "review.row.suspicious": { text: "Suspect", params: [] },
    "review.row.protected": { text: "Protégé", params: [] },
    "review.row.emails": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "review.confirm.trash.undoNote": {
      text: "Annulez depuis Activité tant que votre fournisseur garde la corbeille.",
      params: [],
    },
    "review.row.kept": { text: "Conservé", params: [] },
    "review.confirm.unsubscribe.final": { text: "Impossible à annuler.", params: [] },
    "review.confirm.cancel": { text: "Annuler", params: [] },
    "review.failed": { text: "Je n’ai pas pu le faire. Rien n’a été perdu.", params: [] },
    "review.action.move": { text: "Déplacer vers…", params: [] },
    "review.done.move": {
      text: "{count, plural, one {# email déplacé} other {# emails déplacés}}. Les prochains emails de leurs expéditeurs suivront.",
      params: ["count"],
    },
    "review.action.label": { text: "Ajouter à un sujet", params: [] },
    "review.label.none": { text: "Aucun sujet pour l’instant", params: [] },
    "review.done.label": {
      text: "{count, plural, one {# email ajouté} other {# emails ajoutés}} au sujet",
      params: ["count"],
    },
  },
  ja: {
    "review.row.unknownSender": { text: "送信者不明", params: [] },
    "review.list.more": { text: "さらに表示", params: [] },
    "review.row.suspicious": { text: "不審", params: [] },
    "review.row.protected": { text: "保護中", params: [] },
    "review.row.emails": {
      text: "{count, plural, other {# 件のメール}}",
      params: ["count"],
    },
    "review.confirm.trash.undoNote": {
      text: "プロバイダーがゴミ箱を保持している間は、アクティビティから元に戻せます。",
      params: [],
    },
    "review.row.kept": { text: "保持", params: [] },
    "review.confirm.unsubscribe.final": { text: "元に戻せません。", params: [] },
    "review.confirm.cancel": { text: "キャンセル", params: [] },
    "review.failed": { text: "実行できませんでした。何も失われていません。", params: [] },
    "review.action.move": { text: "移動先…", params: [] },
    "review.done.move": {
      text: "{count, plural, other {#件のメールを移動しました}}。送信元の今後のメールも同じように振り分けます。",
      params: ["count"],
    },
    "review.action.label": { text: "トピックに追加", params: [] },
    "review.label.none": { text: "トピックはまだありません", params: [] },
    "review.done.label": { text: "{count, number} 件をトピックに追加しました", params: ["count"] },
  },
} as const;
