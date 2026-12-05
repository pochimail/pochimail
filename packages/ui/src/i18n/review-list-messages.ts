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
  },
} as const;
