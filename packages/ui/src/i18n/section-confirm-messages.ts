/** A cleanup plan's act and its inline confirmation per locale: the button, the title and the consequence lines say the same act and counts. Plain objects, so the catalogs can spread them in. */
export const sectionConfirmMessages = {
  en: {
    "section.act.ask": { text: "{act}…", params: ["act"] },
    "section.act.archive": {
      text: "Archive {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.archive.title": {
      text: "Archive {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}}",
      params: ["count", "senders"],
    },
    "section.act.unsubscribe": {
      text: "Unsubscribe and archive {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.unsubscribe.title": {
      text: "Unsubscribe and archive {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}}",
      params: ["count", "senders"],
    },
    "section.act.unsubscribeOnly": {
      text: "Unsubscribe from {senders, plural, one {# sender} other {# senders}}",
      params: ["senders"],
    },
    "section.act.trash": {
      text: "Move {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["count"],
    },
    "section.act.trash.title": {
      text: "Move {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}} to the Trash",
      params: ["count", "senders"],
    },
    "section.act.mixed": {
      text: "Clean up {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.mixed.title": {
      text: "Clean up {count, plural, one {# email} other {# emails}} from {senders, plural, one {# sender} other {# senders}}",
      params: ["count", "senders"],
    },
    "section.act.keep": {
      text: "Keep {senders, plural, one {# sender} other {# senders}}",
      params: ["senders"],
    },
    "section.confirm.unsubscribe": {
      text: "I unsubscribe you from {count, plural, one {# sender} other {# senders}}. This part can’t be undone.",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "{count, plural, one {# email leaves} other {# emails leave}} your inbox and {count, plural, one {goes} other {go}} to the Archive. Nothing is deleted.",
      params: ["count"],
    },
    "section.confirm.trash": {
      text: "{count, plural, one {# email goes} other {# emails go}} to the Trash.",
      params: ["count"],
    },
    "section.confirm.frees": { text: "This frees {size}.", params: ["size"] },
    "section.confirm.keep": {
      text: "Keep {count, plural, one {# sender} other {# senders}} and stop suggesting them.",
      params: ["count"],
    },
    "section.confirm.undo": {
      text: "Changed your mind? Undo here, or later from Activity.",
      params: [],
    },
  },
  fr: {
    "section.act.ask": { text: "{act}…", params: ["act"] },
    "section.act.archive": {
      text: "Archiver {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.archive.title": {
      text: "Archiver {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count", "senders"],
    },
    "section.act.unsubscribe": {
      text: "Se désabonner et archiver {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.unsubscribe.title": {
      text: "Se désabonner et archiver {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count", "senders"],
    },
    "section.act.unsubscribeOnly": {
      text: "Se désabonner de {senders, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["senders"],
    },
    "section.act.trash": {
      text: "Mettre {count, plural, one {# email} other {# emails}} à la corbeille",
      params: ["count"],
    },
    "section.act.trash.title": {
      text: "Mettre {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}} à la corbeille",
      params: ["count", "senders"],
    },
    "section.act.mixed": {
      text: "Ranger {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "section.act.mixed.title": {
      text: "Ranger {count, plural, one {# email} other {# emails}} de {senders, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count", "senders"],
    },
    "section.act.keep": {
      text: "Conserver {senders, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["senders"],
    },
    "section.confirm.unsubscribe": {
      text: "Je vous désabonne de {count, plural, one {# expéditeur} other {# expéditeurs}}. Cette partie est irréversible.",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "{count, plural, one {# email quitte} other {# emails quittent}} votre boîte de réception pour les archives. Rien n’est supprimé.",
      params: ["count"],
    },
    "section.confirm.trash": {
      text: "{count, plural, one {# email va} other {# emails vont}} à la corbeille.",
      params: ["count"],
    },
    "section.confirm.frees": { text: "Cela libère {size}.", params: ["size"] },
    "section.confirm.keep": {
      text: "Conserver {count, plural, one {# expéditeur} other {# expéditeurs}} et ne plus les suggérer.",
      params: ["count"],
    },
    "section.confirm.undo": {
      text: "Vous changez d’avis ? Annulez ici, ou plus tard depuis l’activité.",
      params: [],
    },
  },
  ja: {
    "section.act.ask": { text: "{act}…", params: ["act"] },
    "section.act.archive": {
      text: "{count, number}件のメールをアーカイブ",
      params: ["count"],
    },
    "section.act.archive.title": {
      text: "{senders, number}人の送信者の{count, number}件のメールをアーカイブ",
      params: ["count", "senders"],
    },
    "section.act.unsubscribe": {
      text: "配信を停止して{count, number}件のメールをアーカイブ",
      params: ["count"],
    },
    "section.act.unsubscribe.title": {
      text: "{senders, number}人の送信者の配信を停止して{count, number}件のメールをアーカイブ",
      params: ["count", "senders"],
    },
    "section.act.unsubscribeOnly": {
      text: "{senders, number}人の送信者の配信を停止",
      params: ["senders"],
    },
    "section.act.trash": {
      text: "{count, number}件のメールをゴミ箱へ移動",
      params: ["count"],
    },
    "section.act.trash.title": {
      text: "{senders, number}人の送信者の{count, number}件のメールをゴミ箱へ移動",
      params: ["count", "senders"],
    },
    "section.act.mixed": {
      text: "{count, number}件のメールを整理",
      params: ["count"],
    },
    "section.act.mixed.title": {
      text: "{senders, number}人の送信者の{count, number}件のメールを整理",
      params: ["count", "senders"],
    },
    "section.act.keep": {
      text: "{senders, number}人の送信者を残す",
      params: ["senders"],
    },
    "section.confirm.unsubscribe": {
      text: "{count, number}人の送信者の配信を停止します。この部分は元に戻せません。",
      params: ["count"],
    },
    "section.confirm.archive": {
      text: "{count, number}件のメールが受信トレイからアーカイブへ移ります。何も削除されません。",
      params: ["count"],
    },
    "section.confirm.trash": {
      text: "{count, number}件のメールがゴミ箱へ移ります。",
      params: ["count"],
    },
    "section.confirm.frees": { text: "{size}の空きができます。", params: ["size"] },
    "section.confirm.keep": {
      text: "{count, number}人の送信者を残し、今後は提案しません。",
      params: ["count"],
    },
    "section.confirm.undo": {
      text: "気が変わったら、ここで、またはあとでアクティビティから元に戻せます。",
      params: [],
    },
  },
} as const;
