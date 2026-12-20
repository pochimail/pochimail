export const activityMessages = {
  en: {
    "activity.leftAndArchived.title": {
      text: "Left {senders, plural, one {# sender} other {# senders}} and archived {count, plural, one {# email} other {# emails}}",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "Left {senders, plural, one {# sender} other {# senders}} and moved {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["senders", "count"],
    },
    "activity.accounts": {
      text: "{count, plural, one {# account} other {# accounts}}",
      params: ["count"],
    },
    "activity.unsubscribeFinal": { text: "Unsubscribe is final", params: [] },
    "activity.undoCount": { text: "Undo {count, number}", params: ["count"] },
    "activity.filter.label": { text: "Show", params: [] },
    "activity.filter.all": { text: "All", params: [] },
    "activity.filter.undo": { text: "Can undo {count, number}", params: ["count"] },
    "activity.filter.look": { text: "Needs a look {count, number}", params: ["count"] },
    "activity.filter.empty": { text: "Nothing here right now.", params: [] },
    "activity.days.caption": {
      text: "{count, plural, one {# email} other {# emails}} changed in 30 days",
      params: ["count"],
    },
    "activity.days.day": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.subtitle": { text: "Everything I did, and what you can undo", params: [] },
    "activity.intro": {
      text: "Deleted emails stay in the Trash until Gmail or Outlook clears it, about 30 days. Undo brings them back while they are still there.",
      params: [],
    },
    "activity.today": { text: "Today", params: [] },
    "activity.yesterday": { text: "Yesterday", params: [] },
    "activity.archived.title": {
      text: "Archived {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.archived.detail": { text: "They are in the Archive of your accounts.", params: [] },
    "activity.trash.title": {
      text: "Moved {count, plural, one {# email} other {# emails}} to the Trash",
      params: ["count"],
    },
    "activity.trash.detail": { text: "Undo while they are still in the Trash.", params: [] },
    "activity.unsubscribe.title": {
      text: "Unsubscribed from {count, plural, one {# sender} other {# senders}}",
      params: ["count"],
    },
    "activity.unsubscribe.detail": {
      text: "I sent one-click requests. This can’t be undone.",
      params: [],
    },
    "activity.restored.title": {
      text: "Brought back {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.restored.detail": { text: "They are where they were before.", params: [] },
    "activity.other.title": {
      text: "Changed {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "Couldn’t change {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "This change wasn’t confirmed. Check your mail, then pick them again under Clean up if they are still there.",
      params: [],
    },
    "activity.partial.title": {
      text: "Changed {changed, number} of {count, plural, one {# email} other {# emails}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "The other {rest, number} didn’t change. Undo puts back only the {changed, number} that did.",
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
    "activity.refused.detail": {
      text: "It needed your approval, or they are protected.",
      params: [],
    },
    "activity.undone.detail": { text: "Undone. They are back where they were.", params: [] },
    "activity.undone": { text: "Undone", params: [] },
    "activity.cantUndo": { text: "Can’t be undone", params: [] },
    "activity.undoUnavailable": { text: "Undo unavailable", params: [] },
    "activity.undoFailed": { text: "I couldn’t undo that. Try again later.", params: [] },
    "activity.loading": { text: "Loading your activity", params: [] },
    "activity.error.title": { text: "I could not load your activity.", params: [] },
    "activity.more": { text: "Show more", params: [] },
  },
  fr: {
    "activity.leftAndArchived.title": {
      text: "Désabonnement de {senders, plural, one {# expéditeur} other {# expéditeurs}} et {count, plural, one {# email archivé} other {# emails archivés}}",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "Désabonnement de {senders, plural, one {# expéditeur} other {# expéditeurs}} et {count, plural, one {# email déplacé} other {# emails déplacés}} dans la corbeille",
      params: ["senders", "count"],
    },
    "activity.accounts": {
      text: "{count, plural, one {# compte} other {# comptes}}",
      params: ["count"],
    },
    "activity.unsubscribeFinal": { text: "Le désabonnement est définitif", params: [] },
    "activity.undoCount": { text: "Annuler {count, number}", params: ["count"] },
    "activity.filter.label": { text: "Afficher", params: [] },
    "activity.filter.all": { text: "Tout", params: [] },
    "activity.filter.undo": { text: "Annulables {count, number}", params: ["count"] },
    "activity.filter.look": { text: "À vérifier {count, number}", params: ["count"] },
    "activity.filter.empty": { text: "Rien ici pour l’instant.", params: [] },
    "activity.days.caption": {
      text: "{count, plural, one {# email modifié} other {# emails modifiés}} en 30 jours",
      params: ["count"],
    },
    "activity.days.day": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.subtitle": {
      text: "Tout ce que j’ai fait, et ce que vous pouvez annuler",
      params: [],
    },
    "activity.intro": {
      text: "Les emails supprimés restent dans la corbeille jusqu’à ce que Gmail ou Outlook la vide, environ 30 jours. Annuler les remet tant qu’ils y sont.",
      params: [],
    },
    "activity.today": { text: "Aujourd’hui", params: [] },
    "activity.yesterday": { text: "Hier", params: [] },
    "activity.archived.title": {
      text: "{count, plural, one {# email archivé} other {# emails archivés}}",
      params: ["count"],
    },
    "activity.archived.detail": { text: "Ils sont dans les archives de vos comptes.", params: [] },
    "activity.trash.title": {
      text: "{count, plural, one {# email déplacé} other {# emails déplacés}} dans la corbeille",
      params: ["count"],
    },
    "activity.trash.detail": { text: "Annulez tant qu’ils sont dans la corbeille.", params: [] },
    "activity.unsubscribe.title": {
      text: "Désabonnement de {count, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count"],
    },
    "activity.unsubscribe.detail": {
      text: "J’ai envoyé des demandes en un clic. Impossible de l’annuler.",
      params: [],
    },
    "activity.restored.title": {
      text: "{count, plural, one {# email remis} other {# emails remis}} en place",
      params: ["count"],
    },
    "activity.restored.detail": { text: "Ils sont là où ils étaient avant.", params: [] },
    "activity.other.title": {
      text: "{count, plural, one {# email modifié} other {# emails modifiés}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "Impossible de modifier {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "Ce changement n’a pas été confirmé. Vérifiez vos emails, puis choisissez-les de nouveau dans Nettoyer s’ils y sont encore.",
      params: [],
    },
    "activity.partial.title": {
      text: "{changed, number} sur {count, plural, one {# email modifié} other {# emails modifiés}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "Les {rest, number} autres n’ont pas changé. Annuler ne remet en place que les {changed, number} modifiés.",
      params: ["rest", "changed"],
    },
    "activity.undoFailed.detail": {
      text: "L’annulation n’est pas allée au bout : certains emails ne sont peut-être pas revenus. Réessayez Annuler.",
      params: [],
    },
    "activity.refused.title": {
      text: "{count, plural, one {# email laissé} other {# emails laissés}} tel quel",
      params: ["count"],
    },
    "activity.refused.detail": {
      text: "Il fallait votre accord, ou ils sont protégés.",
      params: [],
    },
    "activity.undone.detail": { text: "Annulé. Ils sont revenus où ils étaient.", params: [] },
    "activity.undone": { text: "Annulé", params: [] },
    "activity.cantUndo": { text: "Impossible à annuler", params: [] },
    "activity.undoUnavailable": { text: "Annulation indisponible", params: [] },
    "activity.undoFailed": { text: "Je n’ai pas pu annuler. Réessayez plus tard.", params: [] },
    "activity.loading": { text: "Chargement de votre activité", params: [] },
    "activity.error.title": { text: "Je n’ai pas pu charger votre activité.", params: [] },
    "activity.more": { text: "Afficher plus", params: [] },
  },
  ja: {
    "activity.leftAndArchived.title": {
      text: "{senders, plural, other {#件の送信元}}の配信を停止し、{count, plural, other {#件のメール}}をアーカイブしました",
      params: ["senders", "count"],
    },
    "activity.leftAndTrashed.title": {
      text: "{senders, plural, other {#件の送信元}}の配信を停止し、{count, plural, other {#件のメール}}をゴミ箱に移動しました",
      params: ["senders", "count"],
    },
    "activity.accounts": { text: "{count, plural, other {#アカウント}}", params: ["count"] },
    "activity.unsubscribeFinal": { text: "配信停止は取り消せません", params: [] },
    "activity.undoCount": { text: "{count, number}件を元に戻す", params: ["count"] },
    "activity.filter.label": { text: "表示", params: [] },
    "activity.filter.all": { text: "すべて", params: [] },
    "activity.filter.undo": { text: "元に戻せる {count, number}", params: ["count"] },
    "activity.filter.look": { text: "確認が必要 {count, number}", params: ["count"] },
    "activity.filter.empty": { text: "今は何もありません。", params: [] },
    "activity.days.caption": {
      text: "30日間で{count, plural, other {#件のメール}}を変更しました",
      params: ["count"],
    },
    "activity.days.day": { text: "{count, plural, other {#件}}", params: ["count"] },
    "activity.subtitle": { text: "実行した内容と、元に戻せるもの", params: [] },
    "activity.intro": {
      text: "削除したメールは、GmailやOutlookが空にするまで（約30日間）ゴミ箱に残ります。残っている間は元に戻せます。",
      params: [],
    },
    "activity.today": { text: "今日", params: [] },
    "activity.yesterday": { text: "昨日", params: [] },
    "activity.archived.title": {
      text: "{count, plural, other {#件のメールをアーカイブしました}}",
      params: ["count"],
    },
    "activity.archived.detail": { text: "アカウントのアーカイブにあります。", params: [] },
    "activity.trash.title": {
      text: "{count, plural, other {#件のメールをゴミ箱に移動しました}}",
      params: ["count"],
    },
    "activity.trash.detail": { text: "ゴミ箱にある間は元に戻せます。", params: [] },
    "activity.unsubscribe.title": {
      text: "{count, plural, other {#件の送信元}}の配信を停止しました",
      params: ["count"],
    },
    "activity.unsubscribe.detail": {
      text: "ワンクリックのリクエストを送信しました。元に戻せません。",
      params: [],
    },
    "activity.restored.title": {
      text: "{count, plural, other {#件のメールを元に戻しました}}",
      params: ["count"],
    },
    "activity.restored.detail": { text: "元の場所に戻っています。", params: [] },
    "activity.other.title": {
      text: "{count, plural, other {#件のメールを変更しました}}",
      params: ["count"],
    },
    "activity.failed.title": {
      text: "{count, plural, other {#件のメール}}を変更できませんでした",
      params: ["count"],
    },
    "activity.failed.detail": {
      text: "この変更は確認できませんでした。メールを確認し、まだ残っている場合は「整理する」でもう一度選んでください。",
      params: [],
    },
    "activity.partial.title": {
      text: "{count, plural, other {#件中{changed, number}件のメールを変更しました}}",
      params: ["changed", "count"],
    },
    "activity.partial.detail": {
      text: "残りの{rest, number}件は変更されていません。元に戻すと、変更した{changed, number}件だけが戻ります。",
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
    "activity.undone.detail": { text: "元に戻しました。元の場所にあります。", params: [] },
    "activity.undone": { text: "元に戻しました", params: [] },
    "activity.cantUndo": { text: "元に戻せません", params: [] },
    "activity.undoUnavailable": { text: "元に戻せなくなりました", params: [] },
    "activity.undoFailed": {
      text: "元に戻せませんでした。後でもう一度お試しください。",
      params: [],
    },
    "activity.loading": { text: "アクティビティを読み込み中", params: [] },
    "activity.error.title": { text: "アクティビティを読み込めませんでした。", params: [] },
    "activity.more": { text: "もっと見る", params: [] },
  },
} as const;
