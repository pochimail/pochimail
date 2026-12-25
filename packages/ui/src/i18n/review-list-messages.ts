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
    "review.row.kept": { text: "Kept", params: [] },
    "review.confirm.cancel": { text: "Cancel", params: [] },
    "review.failed": { text: "I couldn’t do that. Nothing was lost.", params: [] },
    "review.action.move": { text: "Move to…", params: [] },
    "review.done.move": {
      text: "Moved {count, plural, one {# email} other {# emails}}. Their senders’ next emails follow.",
      params: ["count"],
    },
    "review.action.label": { text: "Add to a topic", params: [] },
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
      text: "{count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "review.row.kept": { text: "Conservé", params: [] },
    "review.confirm.cancel": { text: "Annuler", params: [] },
    "review.failed": { text: "L’action a échoué. Rien n’a été perdu.", params: [] },
    "review.action.move": { text: "Déplacer vers…", params: [] },
    "review.done.move": {
      text: "{count, plural, one {# e-mail déplacé} other {# e-mails déplacés}}. Les prochains e-mails de ces expéditeurs iront au même endroit.",
      params: ["count"],
    },
    "review.action.label": { text: "Ajouter à un sujet", params: [] },
    "review.done.label": {
      text: "{count, plural, one {# e-mail ajouté} other {# e-mails ajoutés}} au sujet",
      params: ["count"],
    },
  },
  ja: {
    "review.row.unknownSender": { text: "送信元不明", params: [] },
    "review.list.more": { text: "さらに表示", params: [] },
    "review.row.suspicious": { text: "不審", params: [] },
    "review.row.protected": { text: "保護中", params: [] },
    "review.row.emails": {
      text: "{count, plural, other {#件のメール}}",
      params: ["count"],
    },
    "review.row.kept": { text: "残す", params: [] },
    "review.confirm.cancel": { text: "キャンセル", params: [] },
    "review.failed": { text: "実行できませんでした。何も失われていません。", params: [] },
    "review.action.move": { text: "移動先…", params: [] },
    "review.done.move": {
      text: "{count, plural, other {#件のメールを移動しました}}。これらの送信元から今後届くメールも同じ場所に振り分けます。",
      params: ["count"],
    },
    "review.action.label": { text: "トピックに追加", params: [] },
    "review.done.label": {
      text: "{count, number}件のメールをトピックに追加しました",
      params: ["count"],
    },
  },
} as const;
