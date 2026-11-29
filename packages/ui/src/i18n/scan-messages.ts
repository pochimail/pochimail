/** Scan dock copy per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const scanMessages = {
  en: {
    "nav.unclassified": {
      text: "{count, plural, one {# email is} other {# emails are}} not classified yet.",
      params: ["count"],
    },
    "scan.dock.label": { text: "Scan", params: [] },
    "scan.dock.action": { text: "Scan", params: [] },
    "scan.dock.last": {
      text: "Last scan {when} · {count, number} checked",
      params: ["when", "count"],
    },
    "scan.dock.never": { text: "Scan to see what you can clean up", params: [] },
    "scan.dock.justNow": { text: "just now", params: [] },
    "scan.dock.running": { text: "Scanning…", params: [] },
    "scan.dock.progress": {
      text: "{processed, number} / {total, number} emails",
      params: ["processed", "total"],
    },
    "scan.dock.progressNoTotal": {
      text: "{processed, number} emails so far",
      params: ["processed"],
    },
    "scan.dock.pause": { text: "Pause scan", params: [] },
    "scan.dock.resume": { text: "Resume", params: [] },
    "scan.dock.stop": { text: "Stop", params: [] },
    "scan.dock.paused": { text: "Paused · {progress}", params: ["progress"] },
    "scan.dock.done": { text: "Done · {count, number} checked", params: ["count"] },
    "scan.dock.view": { text: "View", params: [] },
    "scan.dock.failed": { text: "Scan failed", params: [] },
    "scan.dock.retry": { text: "Retry", params: [] },
    "scan.dock.reason.offline": {
      text: "You’re offline. I’ll continue where I stopped.",
      params: [],
    },
    "scan.dock.reason.rate-limited": {
      text: "Your provider asked me to slow down. Try again in a few minutes.",
      params: [],
    },
    "scan.dock.reason.auth-expired": { text: "An account needs to be reconnected.", params: [] },
    "scan.dock.reason.model-unavailable": {
      text: "The local model is not available, so your email is not checked yet. Try again in a moment.",
      params: [],
    },
    "scan.dock.reason.unknown": {
      text: "Something interrupted the scan. Nothing was changed.",
      params: [],
    },
  },
  fr: {
    "nav.unclassified": {
      text: "{count, plural, one {# email n’est pas classé} other {# emails ne sont pas classés}} pour l’instant.",
      params: ["count"],
    },
    "scan.dock.label": { text: "Analyse", params: [] },
    "scan.dock.action": { text: "Analyser", params: [] },
    "scan.dock.last": {
      text: "Dernière analyse {when} · {count, number} vérifiés",
      params: ["when", "count"],
    },
    "scan.dock.never": { text: "Analysez pour voir quoi nettoyer", params: [] },
    "scan.dock.justNow": { text: "à l’instant", params: [] },
    "scan.dock.running": { text: "Analyse en cours…", params: [] },
    "scan.dock.progress": {
      text: "{processed, number} / {total, number} emails",
      params: ["processed", "total"],
    },
    "scan.dock.progressNoTotal": {
      text: "{processed, number} emails pour l’instant",
      params: ["processed"],
    },
    "scan.dock.pause": { text: "Mettre l’analyse en pause", params: [] },
    "scan.dock.resume": { text: "Reprendre", params: [] },
    "scan.dock.stop": { text: "Arrêter", params: [] },
    "scan.dock.paused": { text: "En pause · {progress}", params: ["progress"] },
    "scan.dock.done": { text: "Terminé · {count, number} vérifiés", params: ["count"] },
    "scan.dock.view": { text: "Voir", params: [] },
    "scan.dock.failed": { text: "Échec de l’analyse", params: [] },
    "scan.dock.retry": { text: "Réessayer", params: [] },
    "scan.dock.reason.offline": {
      text: "Vous êtes hors ligne. Je reprendrai là où je me suis arrêté.",
      params: [],
    },
    "scan.dock.reason.rate-limited": {
      text: "Votre fournisseur m’a demandé de ralentir. Réessayez dans quelques minutes.",
      params: [],
    },
    "scan.dock.reason.auth-expired": { text: "Un compte doit être reconnecté.", params: [] },
    "scan.dock.reason.model-unavailable": {
      text: "Le modèle local n’est pas disponible : vos emails ne sont pas encore vérifiés. Réessayez dans un instant.",
      params: [],
    },
    "scan.dock.reason.unknown": {
      text: "Quelque chose a interrompu l’analyse. Rien n’a été modifié.",
      params: [],
    },
  },
  ja: {
    "nav.unclassified": {
      text: "{count, number} 件のメールはまだ分類されていません。",
      params: ["count"],
    },
    "scan.dock.label": { text: "スキャン", params: [] },
    "scan.dock.action": { text: "スキャン", params: [] },
    "scan.dock.last": {
      text: "前回のスキャン {when} · {count, number}件を確認",
      params: ["when", "count"],
    },
    "scan.dock.never": { text: "スキャンして整理できるものを見つけます", params: [] },
    "scan.dock.justNow": { text: "たった今", params: [] },
    "scan.dock.running": { text: "スキャン中…", params: [] },
    "scan.dock.progress": {
      text: "{processed, number} / {total, number}件",
      params: ["processed", "total"],
    },
    "scan.dock.progressNoTotal": { text: "これまでに{processed, number}件", params: ["processed"] },
    "scan.dock.pause": { text: "スキャンを一時停止", params: [] },
    "scan.dock.resume": { text: "再開", params: [] },
    "scan.dock.stop": { text: "停止", params: [] },
    "scan.dock.paused": { text: "一時停止中 · {progress}", params: ["progress"] },
    "scan.dock.done": { text: "完了 · {count, number}件を確認", params: ["count"] },
    "scan.dock.view": { text: "見る", params: [] },
    "scan.dock.failed": { text: "スキャンに失敗しました", params: [] },
    "scan.dock.retry": { text: "再試行", params: [] },
    "scan.dock.reason.offline": {
      text: "オフラインです。止まったところから続けます。",
      params: [],
    },
    "scan.dock.reason.rate-limited": {
      text: "プロバイダーから速度を落とすよう求められました。数分後にもう一度お試しください。",
      params: [],
    },
    "scan.dock.reason.auth-expired": { text: "再接続が必要なアカウントがあります。", params: [] },
    "scan.dock.reason.model-unavailable": {
      text: "ローカルモデルを利用できないため、メールはまだ整理されていません。しばらくしてからもう一度お試しください。",
      params: [],
    },
    "scan.dock.reason.unknown": {
      text: "スキャンが中断されました。何も変更されていません。",
      params: [],
    },
  },
} as const;
