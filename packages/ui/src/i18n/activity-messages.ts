export const activityMessages = {
  en: {
    "activity.leftAndArchived.title": {
      text: "Unsubscribed from {senders, plural, one {# sender} other {# senders}}, archived {count, plural, one {# email} other {# emails}}",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "Unsubscribed from {senders, plural, one {# sender} other {# senders}}, moved {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["senders", "count"],
    },
    "activity.automatic": { text: "Automatic", params: [] },
    "activity.accounts": {
      text: "{count, plural, one {# account} other {# accounts}}",
      params: ["count"],
    },
    "activity.undoCount": { text: "Undo {count, number}", params: ["count"] },
    "activity.filter.label": { text: "Show", params: [] },
    "activity.filter.all": { text: "All", params: [] },
    "activity.filter.undo": { text: "Can undo", params: [] },
    "activity.filter.look": { text: "Needs a look", params: [] },
    "activity.filter.empty": { text: "Nothing here right now.", params: [] },
    "activity.days.caption": {
      text: "{count, plural, one {# email} other {# emails}} changed in 30 days",
      params: ["count"],
    },
    "activity.days.day": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.intro": { text: "The Trash empties after about 30 days.", params: [] },
    "activity.today": { text: "Today", params: [] },
    "activity.yesterday": { text: "Yesterday", params: [] },
    "activity.archived.title": {
      text: "Archived {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.trash.title": {
      text: "Moved {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["count"],
    },
    "activity.unsubscribe.title": {
      text: "Unsubscribed from {count, plural, one {# sender} other {# senders}}",
      params: ["count"],
    },
    "activity.restored.title": {
      text: "Brought back {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.other.title": {
      text: "Changed {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "Couldn’t change {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "Not confirmed. Check your email and try again in Clean up.",
      params: [],
    },
    "activity.partial.title": {
      text: "Changed {changed, number} of {count, plural, one {# email} other {# emails}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "{rest, number} didn’t change. Undo restores the {changed, number} that did.",
      params: ["rest", "changed"],
    },
    "activity.undoFailed.detail": {
      text: "Undo didn’t finish: some emails may not have moved back. Try Undo again.",
      params: [],
    },
    "activity.refused.title": {
      text: "Left {count, plural, one {# email} other {# emails}} alone",
      params: ["count"],
    },
    "activity.refused.detail": { text: "Needs your approval, or protected.", params: [] },
    "activity.undone": { text: "Undone", params: [] },
    "activity.cantUndo": { text: "Can’t be undone", params: [] },
    "activity.undoUnavailable": { text: "Undo unavailable", params: [] },
    "activity.undoFailed": { text: "I couldn’t undo that. Try again later.", params: [] },
    "activity.loading": { text: "Loading your activity", params: [] },
    "activity.error.title": { text: "Activity didn’t load", params: [] },
    "activity.more": { text: "Show more", params: [] },
  },
  fr: {
    "activity.leftAndArchived.title": {
      text: "{senders, plural, one {# désabonnement} other {# désabonnements}}, {count, plural, one {# e-mail archivé} other {# e-mails archivés}}",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "{senders, plural, one {# désabonnement} other {# désabonnements}}, {count, plural, one {# e-mail mis à la corbeille} other {# e-mails mis à la corbeille}}",
      params: ["senders", "count"],
    },
    "activity.automatic": { text: "Automatique", params: [] },
    "activity.accounts": {
      text: "{count, plural, one {# compte} other {# comptes}}",
      params: ["count"],
    },
    "activity.undoCount": { text: "Annuler {count, number}", params: ["count"] },
    "activity.filter.label": { text: "Afficher", params: [] },
    "activity.filter.all": { text: "Tout", params: [] },
    "activity.filter.undo": { text: "Annulables", params: [] },
    "activity.filter.look": { text: "À vérifier", params: [] },
    "activity.filter.empty": { text: "Rien ici pour l’instant.", params: [] },
    "activity.days.caption": {
      text: "{count, plural, one {# e-mail modifié} other {# e-mails modifiés}} en 30 jours",
      params: ["count"],
    },
    "activity.days.day": {
      text: "{count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "activity.intro": { text: "La corbeille est vidée au bout d’environ 30 jours.", params: [] },
    "activity.today": { text: "Aujourd’hui", params: [] },
    "activity.yesterday": { text: "Hier", params: [] },
    "activity.archived.title": {
      text: "{count, plural, one {# e-mail archivé} other {# e-mails archivés}}",
      params: ["count"],
    },
    "activity.trash.title": {
      text: "{count, plural, one {# e-mail mis à la corbeille} other {# e-mails mis à la corbeille}}",
      params: ["count"],
    },
    "activity.unsubscribe.title": {
      text: "Désabonnement de {count, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count"],
    },
    "activity.restored.title": {
      text: "{count, plural, one {# e-mail restauré} other {# e-mails restaurés}}",
      params: ["count"],
    },
    "activity.other.title": {
      text: "{count, plural, one {# e-mail modifié} other {# e-mails modifiés}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "Impossible de modifier {count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "Non confirmé. Vérifiez vos e-mails, puis réessayez dans Nettoyage.",
      params: [],
    },
    "activity.partial.title": {
      text: "{changed, number} sur {count, plural, one {# e-mail modifié} other {# e-mails modifiés}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "E-mails inchangés : {rest, number}. Annuler rétablit les {changed, number} modifiés.",
      params: ["rest", "changed"],
    },
    "activity.undoFailed.detail": {
      text: "L’annulation est incomplète : certains e-mails ne sont peut-être pas revenus. Cliquez de nouveau sur Annuler.",
      params: [],
    },
    "activity.refused.title": {
      text: "{count, plural, one {# e-mail laissé en place} other {# e-mails laissés en place}}",
      params: ["count"],
    },
    "activity.refused.detail": {
      text: "Votre accord est nécessaire, ou l’e-mail est protégé.",
      params: [],
    },
    "activity.undone": { text: "Annulé", params: [] },
    "activity.cantUndo": { text: "Impossible à annuler", params: [] },
    "activity.undoUnavailable": { text: "Annulation indisponible", params: [] },
    "activity.undoFailed": { text: "Je n’ai pas pu annuler. Réessayez plus tard.", params: [] },
    "activity.loading": { text: "Chargement de votre activité", params: [] },
    "activity.error.title": { text: "L’activité n’a pas pu être chargée", params: [] },
    "activity.more": { text: "Afficher plus", params: [] },
  },
  ja: {
    "activity.leftAndArchived.title": {
      text: "{senders, number}件の配信を停止し、{count, number}件をアーカイブしました",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "{senders, number}件の配信を停止し、{count, number}件をゴミ箱へ移動しました",
      params: ["senders", "count"],
    },
    "activity.automatic": { text: "自動", params: [] },
    "activity.accounts": { text: "{count, plural, other {アカウント#件}}", params: ["count"] },
    "activity.undoCount": { text: "{count, number}件を元に戻す", params: ["count"] },
    "activity.filter.label": { text: "表示", params: [] },
    "activity.filter.all": { text: "すべて", params: [] },
    "activity.filter.undo": { text: "元に戻せる", params: [] },
    "activity.filter.look": { text: "確認が必要", params: [] },
    "activity.filter.empty": { text: "今は何もありません。", params: [] },
    "activity.days.caption": {
      text: "30日間で{count, plural, other {#件のメール}}を変更しました",
      params: ["count"],
    },
    "activity.days.day": { text: "{count, plural, other {#件}}", params: ["count"] },
    "activity.intro": { text: "ゴミ箱は約30日で空になります。", params: [] },
    "activity.today": { text: "今日", params: [] },
    "activity.yesterday": { text: "昨日", params: [] },
    "activity.archived.title": {
      text: "{count, plural, other {#件のメールをアーカイブしました}}",
      params: ["count"],
    },
    "activity.trash.title": {
      text: "{count, plural, other {#件のメールをゴミ箱へ移動しました}}",
      params: ["count"],
    },
    "activity.unsubscribe.title": {
      text: "{count, plural, other {#件の送信元の配信を停止しました}}",
      params: ["count"],
    },
    "activity.restored.title": {
      text: "{count, plural, other {#件のメールを元に戻しました}}",
      params: ["count"],
    },
    "activity.other.title": {
      text: "{count, plural, other {#件のメールを変更しました}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "{count, plural, other {#件のメール}}を変更できませんでした",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "確認できませんでした。メールを確認して、「整理」からもう一度お試しください。",
      params: [],
    },
    "activity.partial.title": {
      text: "{count, plural, other {#件中{changed, number}件のメールを変更しました}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "{rest, number}件は変更されませんでした。元に戻すと、変更された{changed, number}件が戻ります。",
      params: ["rest", "changed"],
    },
    "activity.undoFailed.detail": {
      text: "元に戻す処理が完了しませんでした。一部のメールが戻っていない可能性があります。もう一度「元に戻す」をお試しください。",
      params: [],
    },
    "activity.refused.title": {
      text: "{count, plural, other {#件のメール}}はそのままにしました",
      params: ["count"],
    },
    "activity.refused.detail": { text: "承認が必要か、保護されています。", params: [] },
    "activity.undone": { text: "元に戻しました", params: [] },
    "activity.cantUndo": { text: "元に戻せません", params: [] },
    "activity.undoUnavailable": { text: "元に戻せなくなりました", params: [] },
    "activity.undoFailed": {
      text: "元に戻せませんでした。しばらくしてからもう一度お試しください。",
      params: [],
    },
    "activity.loading": { text: "アクティビティを読み込み中", params: [] },
    "activity.error.title": { text: "アクティビティを読み込めませんでした", params: [] },
    "activity.more": { text: "さらに表示", params: [] },
  },
} as const;
