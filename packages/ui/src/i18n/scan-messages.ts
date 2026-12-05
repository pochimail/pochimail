/** Scan status copy per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const scanMessages = {
  en: {
    "nav.unclassified": {
      text: "{count, plural, one {# email is} other {# emails are}} not classified yet.",
      params: ["count"],
    },
    "scan.line.never": { text: "Nothing checked yet", params: [] },
    "scan.line.checked": { text: "Checked {when}", params: ["when"] },
    "scan.line.done": { text: "Done · {count, number} emails", params: ["count"] },
    "scan.line.reading": { text: "Reading", params: [] },
    "scan.line.paused": { text: "Paused", params: [] },
    "scan.line.offline": { text: "Offline. I’ll pick up when you’re back.", params: [] },
    "scan.line.checkNow": { text: "Check now", params: [] },
    "scan.line.checkAgain": { text: "Check again", params: [] },
    "scan.line.readOf": {
      text: "{processed, number} of {total, number}",
      params: ["processed", "total"],
    },
    "scan.line.readSoFar": { text: "{processed, number}", params: ["processed"] },
    "scan.line.pause": { text: "Pause", params: [] },
    "scan.line.resume": { text: "Resume", params: [] },
    "scan.line.retry": { text: "Retry", params: [] },
    "scan.line.reconnect": { text: "Reconnect", params: [] },
    "scan.line.actionFailed": { text: "That didn’t work. Try again.", params: [] },
    "scan.justNow": { text: "just now", params: [] },
    "scan.line.reason.rate-limited": {
      text: "Your provider asked me to slow down. Retry in a few minutes.",
      params: [],
    },
    "scan.line.reason.auth-expired": {
      text: "An account needs to be reconnected.",
      params: [],
    },
    "scan.line.reason.model-unavailable": {
      text: "The local model isn’t ready yet. Try again in a moment.",
      params: [],
    },
    "scan.line.reason.unknown": {
      text: "Something interrupted the scan. Nothing was changed.",
      params: [],
    },
  },
  fr: {
    "nav.unclassified": {
      text: "{count, plural, one {# email n’est pas classé} other {# emails ne sont pas classés}} pour l’instant.",
      params: ["count"],
    },
    "scan.line.never": { text: "Rien n’a encore été vérifié", params: [] },
    "scan.line.checked": { text: "Vérifié {when}", params: ["when"] },
    "scan.line.done": { text: "Terminé · {count, number} emails", params: ["count"] },
    "scan.line.reading": { text: "Lecture en cours", params: [] },
    "scan.line.paused": { text: "En pause", params: [] },
    "scan.line.offline": { text: "Hors ligne. Je reprendrai à votre retour.", params: [] },
    "scan.line.checkNow": { text: "Vérifier", params: [] },
    "scan.line.checkAgain": { text: "Vérifier à nouveau", params: [] },
    "scan.line.readOf": {
      text: "{processed, number} sur {total, number}",
      params: ["processed", "total"],
    },
    "scan.line.readSoFar": { text: "{processed, number}", params: ["processed"] },
    "scan.line.pause": { text: "Pause", params: [] },
    "scan.line.resume": { text: "Reprendre", params: [] },
    "scan.line.retry": { text: "Réessayer", params: [] },
    "scan.line.reconnect": { text: "Reconnecter", params: [] },
    "scan.line.actionFailed": { text: "Cela n’a pas fonctionné. Réessayez.", params: [] },
    "scan.justNow": { text: "à l’instant", params: [] },
    "scan.line.reason.rate-limited": {
      text: "Votre fournisseur m’a demandé de ralentir. Réessayez dans quelques minutes.",
      params: [],
    },
    "scan.line.reason.auth-expired": {
      text: "Un compte doit être reconnecté.",
      params: [],
    },
    "scan.line.reason.model-unavailable": {
      text: "Le modèle local n’est pas encore prêt. Réessayez dans un instant.",
      params: [],
    },
    "scan.line.reason.unknown": {
      text: "Quelque chose a interrompu l’analyse. Rien n’a été modifié.",
      params: [],
    },
  },
  ja: {
    "nav.unclassified": {
      text: "{count, number} 件のメールはまだ分類されていません。",
      params: ["count"],
    },
    "scan.line.never": { text: "まだ確認していません", params: [] },
    "scan.line.checked": { text: "{when}に確認", params: ["when"] },
    "scan.line.done": { text: "完了 · {count, number}件", params: ["count"] },
    "scan.line.reading": { text: "読み込み中", params: [] },
    "scan.line.paused": { text: "一時停止中", params: [] },
    "scan.line.offline": { text: "オフラインです。接続が戻ったら再開します。", params: [] },
    "scan.line.checkNow": { text: "今すぐ確認", params: [] },
    "scan.line.checkAgain": { text: "もう一度確認", params: [] },
    "scan.line.readOf": {
      text: "{total, number}件中{processed, number}件",
      params: ["processed", "total"],
    },
    "scan.line.readSoFar": { text: "{processed, number}件", params: ["processed"] },
    "scan.line.pause": { text: "一時停止", params: [] },
    "scan.line.resume": { text: "再開", params: [] },
    "scan.line.retry": { text: "再試行", params: [] },
    "scan.line.reconnect": { text: "再接続", params: [] },
    "scan.line.actionFailed": {
      text: "うまくいきませんでした。もう一度お試しください。",
      params: [],
    },
    "scan.justNow": { text: "たった今", params: [] },
    "scan.line.reason.rate-limited": {
      text: "プロバイダーから速度を落とすよう求められました。数分後にもう一度お試しください。",
      params: [],
    },
    "scan.line.reason.auth-expired": {
      text: "再接続が必要なアカウントがあります。",
      params: [],
    },
    "scan.line.reason.model-unavailable": {
      text: "ローカルモデルがまだ使えません。しばらくしてからもう一度お試しください。",
      params: [],
    },
    "scan.line.reason.unknown": {
      text: "スキャンが中断されました。何も変更されていません。",
      params: [],
    },
  },
} as const;
