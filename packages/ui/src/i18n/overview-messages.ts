export const overviewMessages = {
  en: {
    "overview.title": { text: "Overview", params: [] },
    "overview.promise.device": {
      text: "Your email never leaves this {device}.",
      params: ["device"],
    },
    "overview.email.count": {
      text: "{count, plural, =0 {No emails} one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.accounts": {
      text: "{count, plural, one {# account} other {# accounts}}",
      params: ["count"],
    },
    "overview.clean.never": {
      text: "Nothing changes until you approve it. Emails that look important are never selected.",
      params: [],
    },
    "overview.sorting": {
      text: "Checking your email privately on this {device}",
      params: ["device"],
    },
    "overview.pause": { text: "Pause", params: [] },
    "overview.resume": { text: "Resume", params: [] },
    "overview.empty.title": { text: "No emails yet", params: [] },
    "overview.empty.description": { text: "Connect an email account.", params: [] },
    "overview.empty.action": { text: "Connect an account", params: [] },
    "overview.syncing.title": { text: "Syncing your first emails", params: [] },
    "overview.worker.unavailable": { text: "I could not load your overview.", params: [] },
    "overview.retry": { text: "Try again", params: [] },
    "overview.loading": { text: "Loading your overview", params: [] },
  },
  fr: {
    "overview.title": { text: "Vue d’ensemble", params: [] },
    "overview.promise.device": {
      text: "Vos e-mails ne quittent jamais votre {device}.",
      params: ["device"],
    },
    "overview.email.count": {
      text: "{count, plural, =0 {Aucun e-mail} one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "overview.accounts": {
      text: "{count, plural, one {# compte} other {# comptes}}",
      params: ["count"],
    },
    "overview.clean.never": {
      text: "Rien ne change sans votre accord. Les e-mails qui semblent importants ne sont jamais sélectionnés.",
      params: [],
    },
    "overview.sorting": {
      text: "J’analyse vos e-mails en privé sur votre {device}",
      params: ["device"],
    },
    "overview.pause": { text: "Pause", params: [] },
    "overview.resume": { text: "Reprendre", params: [] },
    "overview.empty.title": { text: "Aucun e-mail pour l’instant", params: [] },
    "overview.empty.description": { text: "Connectez un compte de messagerie.", params: [] },
    "overview.empty.action": { text: "Connecter un compte", params: [] },
    "overview.syncing.title": { text: "Synchronisation de vos premiers e-mails", params: [] },
    "overview.worker.unavailable": {
      text: "Je n’ai pas pu charger la vue d’ensemble.",
      params: [],
    },
    "overview.retry": { text: "Réessayer", params: [] },
    "overview.loading": { text: "Chargement de la vue d’ensemble", params: [] },
  },
  ja: {
    "overview.title": { text: "概要", params: [] },
    "overview.promise.device": {
      text: "メールがこの{device}の外に出ることはありません。",
      params: ["device"],
    },
    "overview.email.count": {
      text: "{count, plural, =0 {メールはありません} other {#件のメール}}",
      params: ["count"],
    },
    "overview.accounts": { text: "{count, plural, other {#件のアカウント}}", params: ["count"] },
    "overview.clean.never": {
      text: "承認するまで何も変わりません。重要そうなメールは選択されません。",
      params: [],
    },
    "overview.sorting": {
      text: "この{device}内だけでメールを確認しています",
      params: ["device"],
    },
    "overview.pause": { text: "一時停止", params: [] },
    "overview.resume": { text: "再開", params: [] },
    "overview.empty.title": { text: "まだメールがありません", params: [] },
    "overview.empty.description": { text: "メールアカウントを接続してください。", params: [] },
    "overview.empty.action": { text: "アカウントを接続する", params: [] },
    "overview.syncing.title": { text: "最初のメールを同期中", params: [] },
    "overview.worker.unavailable": { text: "概要を読み込めませんでした。", params: [] },
    "overview.retry": { text: "再試行", params: [] },
    "overview.loading": { text: "概要を読み込んでいます", params: [] },
  },
} as const;
