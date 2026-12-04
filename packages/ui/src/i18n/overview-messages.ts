/** Overview copy per locale. Plain objects, so this file needs nothing from the catalogs that spread it in. */
export const overviewMessages = {
  en: {
    "overview.title": { text: "Overview", params: [] },
    "overview.privacy": {
      text: "Everything stays on this device. Nothing is sent anywhere.",
      params: [],
    },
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
    "overview.empty.description": {
      text: "Connect Gmail or Outlook and I’ll find the newsletters and promotions you can clean up.",
      params: [],
    },
    "overview.empty.action": { text: "Connect an account", params: [] },
    "overview.syncing.title": { text: "Syncing your first emails", params: [] },
    "overview.syncing.description": {
      text: "I’m reading your first emails on this device. What you can clean up will show here soon.",
      params: [],
    },
    "overview.worker.unavailable": { text: "I could not load your overview.", params: [] },
    "overview.retry": { text: "Try again", params: [] },
    "overview.loading": { text: "Loading your overview", params: [] },
  },
  fr: {
    "overview.title": { text: "Vue d’ensemble", params: [] },
    "overview.privacy": {
      text: "Tout reste sur cet appareil. Rien n’est envoyé nulle part.",
      params: [],
    },
    "overview.promise.device": {
      text: "Vos emails ne quittent jamais votre {device}.",
      params: ["device"],
    },
    "overview.email.count": {
      text: "{count, plural, =0 {Aucun email} one {# email} other {# emails}}",
      params: ["count"],
    },
    "overview.accounts": {
      text: "{count, plural, one {# compte} other {# comptes}}",
      params: ["count"],
    },
    "overview.clean.never": {
      text: "Rien ne change sans votre accord. Les emails qui semblent importants ne sont jamais sélectionnés.",
      params: [],
    },
    "overview.sorting": {
      text: "Je vérifie vos emails en privé sur votre {device}",
      params: ["device"],
    },
    "overview.pause": { text: "Pause", params: [] },
    "overview.resume": { text: "Reprendre", params: [] },
    "overview.empty.title": { text: "Aucun email pour l’instant", params: [] },
    "overview.empty.description": {
      text: "Connectez Gmail ou Outlook et je trouverai les newsletters et promotions que vous pouvez nettoyer.",
      params: [],
    },
    "overview.empty.action": { text: "Connecter un compte", params: [] },
    "overview.syncing.title": { text: "Synchronisation de vos premiers emails", params: [] },
    "overview.syncing.description": {
      text: "Je lis vos premiers emails sur cet appareil. Ce que vous pouvez nettoyer s’affichera ici bientôt.",
      params: [],
    },
    "overview.worker.unavailable": {
      text: "Je n’ai pas pu charger la vue d’ensemble.",
      params: [],
    },
    "overview.retry": { text: "Réessayer", params: [] },
    "overview.loading": { text: "Chargement de la vue d’ensemble", params: [] },
  },
  ja: {
    "overview.title": { text: "概要", params: [] },
    "overview.privacy": {
      text: "すべてこの端末の中に留まります。どこにも送信されません。",
      params: [],
    },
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
      text: "この{device}の中だけでメールを確認しています。",
      params: ["device"],
    },
    "overview.pause": { text: "一時停止", params: [] },
    "overview.resume": { text: "再開", params: [] },
    "overview.empty.title": { text: "まだメールがありません", params: [] },
    "overview.empty.description": {
      text: "GmailまたはOutlookを接続すると、整理できるニュースレターや広告メールを見つけます。",
      params: [],
    },
    "overview.empty.action": { text: "アカウントを接続する", params: [] },
    "overview.syncing.title": { text: "最初のメールを同期しています", params: [] },
    "overview.syncing.description": {
      text: "この端末の中で最初のメールを読み込んでいます。整理できるものがまもなくここに表示されます。",
      params: [],
    },
    "overview.worker.unavailable": { text: "概要を読み込めませんでした。", params: [] },
    "overview.retry": { text: "もう一度試す", params: [] },
    "overview.loading": { text: "概要を読み込んでいます", params: [] },
  },
} as const;
