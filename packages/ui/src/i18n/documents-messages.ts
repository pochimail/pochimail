/** Documents screen copy: the library, the kinds and what Pochi says per locale. Plain objects, so the catalogs can spread it in. */
export const documentsMessages = {
  en: {
    "documents.loading": { text: "Loading your documents", params: [] },
    "documents.error.title": { text: "I could not load your documents.", params: [] },
    "documents.result": {
      text: "{saved, number} saved · {already, number} already saved · {failed, number} could not be saved",
      params: ["saved", "already", "failed"],
    },
    "documents.found": {
      text: "{count, plural, one {# document} other {# documents}} found in your email",
      params: ["count"],
    },
    "documents.unread": {
      text: "{count, plural, one {# email} other {# emails}} still being read",
      params: ["count"],
    },
    "documents.default.to": { text: "Everything else goes to {folder}", params: ["folder"] },
    "documents.default.none": { text: "No default folder yet", params: [] },
    "documents.folder.default": { text: "Default folder", params: [] },
    "documents.folder.current": { text: "Saving to {folder}", params: ["folder"] },
    "documents.folder.choose": { text: "Choose folder", params: [] },
    "documents.change": { text: "Change", params: [] },
    "documents.change.for": { text: "Change the folder for {kind}", params: ["kind"] },
    "documents.save": { text: "Save all {count, number}", params: ["count"] },
    "documents.kind.invoice": { text: "Invoices", params: [] },
    "documents.kind.payslip": { text: "Payslips", params: [] },
    "documents.kind.id": { text: "IDs", params: [] },
    "documents.kind.contract": { text: "Contracts", params: [] },
    "documents.kind.ticket": { text: "Tickets", params: [] },
    "documents.kind.other": { text: "Other", params: [] },
    "documents.kind.none": { text: "None yet", params: [] },
    "documents.progress": {
      text: "{saved, number} of {count, number} saved",
      params: ["saved", "count"],
    },
    "documents.says.unsaved": {
      text: "{count, plural, one {# document is} other {# documents are}} only in Gmail. I’d save {count, plural, one {it} other {them}} where each kind goes.",
      params: ["count"],
    },
    "documents.says.chooseFolder": {
      text: "{count, plural, one {# document is} other {# documents are}} only in Gmail. Choose where they go and I’ll save them.",
      params: ["count"],
    },
    "documents.says.allSaved": {
      text: "All {count, number} documents are saved. Nothing needs you.",
      params: ["count"],
    },
    "documents.says.reading": {
      text: "I’m reading {count, plural, one {# email} other {# emails}} with a document. They show up here as I go.",
      params: ["count"],
    },
    "documents.says.empty": {
      text: "No documents yet. When an email carries one, I’ll show it here.",
      params: [],
    },
    "documents.says.noAccount": {
      text: "Connect an account and I’ll find your documents.",
      params: [],
    },
    "documents.says.error": { text: "I could not load your documents.", params: [] },
    "documents.says.saved": {
      text: "I saved {count, plural, one {# document} other {# documents}}. They are copies: nothing changed in Gmail.",
      params: ["count"],
    },
    "documents.says.savedSome": {
      text: "I saved {saved, number}; {failed, number} could not be saved.",
      params: ["saved", "failed"],
    },
    "documents.says.noFolder": { text: "Choose a folder first.", params: [] },
    "documents.says.failed": { text: "I could not save these documents.", params: [] },
    "documents.says.busy": {
      text: "I am still saving your documents. Try again in a moment.",
      params: [],
    },
    "documents.says.folderFailed": {
      text: "I could not keep that folder. Choose it again.",
      params: [],
    },
    "documents.retry": { text: "Try again", params: [] },
  },
  fr: {
    "documents.loading": { text: "Chargement de vos documents", params: [] },
    "documents.error.title": { text: "Je n’ai pas pu charger vos documents.", params: [] },
    "documents.result": {
      text: "{saved, number} enregistrés · {already, number} déjà enregistrés · {failed, number} non enregistrés",
      params: ["saved", "already", "failed"],
    },
    "documents.found": {
      text: "{count, plural, one {# document trouvé} other {# documents trouvés}} dans vos emails",
      params: ["count"],
    },
    "documents.unread": {
      text: "{count, plural, one {# email} other {# emails}} en cours de lecture",
      params: ["count"],
    },
    "documents.default.to": { text: "Tout le reste va dans {folder}", params: ["folder"] },
    "documents.default.none": { text: "Pas encore de dossier par défaut", params: [] },
    "documents.folder.default": { text: "Dossier par défaut", params: [] },
    "documents.folder.current": { text: "Enregistrement dans {folder}", params: ["folder"] },
    "documents.folder.choose": { text: "Choisir un dossier", params: [] },
    "documents.change": { text: "Modifier", params: [] },
    "documents.change.for": { text: "Modifier le dossier : {kind}", params: ["kind"] },
    "documents.save": { text: "Tout enregistrer ({count, number})", params: ["count"] },
    "documents.kind.invoice": { text: "Factures", params: [] },
    "documents.kind.payslip": { text: "Bulletins de paie", params: [] },
    "documents.kind.id": { text: "Pièces d’identité", params: [] },
    "documents.kind.contract": { text: "Contrats", params: [] },
    "documents.kind.ticket": { text: "Billets", params: [] },
    "documents.kind.other": { text: "Autres", params: [] },
    "documents.kind.none": { text: "Aucun pour l’instant", params: [] },
    "documents.progress": {
      text: "{saved, number} sur {count, number} enregistrés",
      params: ["saved", "count"],
    },
    "documents.says.unsaved": {
      text: "{count, plural, one {# document est} other {# documents sont}} seulement dans Gmail. Je {count, plural, one {l’enregistrerais} other {les enregistrerais}} là où va chaque type.",
      params: ["count"],
    },
    "documents.says.chooseFolder": {
      text: "{count, plural, one {# document est} other {# documents sont}} seulement dans Gmail. Choisissez où les mettre et je m’en occupe.",
      params: ["count"],
    },
    "documents.says.allSaved": {
      text: "Les {count, number} documents sont enregistrés. Rien ne vous attend.",
      params: ["count"],
    },
    "documents.says.reading": {
      text: "Je lis {count, plural, one {# email} other {# emails}} avec un document. Ils apparaissent ici au fur et à mesure.",
      params: ["count"],
    },
    "documents.says.empty": {
      text: "Pas encore de document. Quand un email en contient un, je le montrerai ici.",
      params: [],
    },
    "documents.says.noAccount": {
      text: "Connectez un compte et je trouverai vos documents.",
      params: [],
    },
    "documents.says.error": { text: "Je n’ai pas pu charger vos documents.", params: [] },
    "documents.says.saved": {
      text: "J’ai enregistré {count, plural, one {# document} other {# documents}}. Ce sont des copies : rien n’a changé dans Gmail.",
      params: ["count"],
    },
    "documents.says.savedSome": {
      text: "J’en ai enregistré {saved, number} ; {failed, number} n’ont pas pu l’être.",
      params: ["saved", "failed"],
    },
    "documents.says.noFolder": { text: "Choisissez d’abord un dossier.", params: [] },
    "documents.says.failed": { text: "Je n’ai pas pu enregistrer ces documents.", params: [] },
    "documents.says.busy": {
      text: "J’enregistre encore vos documents. Réessayez dans un instant.",
      params: [],
    },
    "documents.says.folderFailed": {
      text: "Je n’ai pas pu garder ce dossier. Choisissez-le à nouveau.",
      params: [],
    },
    "documents.retry": { text: "Réessayer", params: [] },
  },
  ja: {
    "documents.loading": { text: "ドキュメントを読み込み中", params: [] },
    "documents.error.title": { text: "ドキュメントを読み込めませんでした。", params: [] },
    "documents.result": {
      text: "保存 {saved, number} 件 · 保存済み {already, number} 件 · 失敗 {failed, number} 件",
      params: ["saved", "already", "failed"],
    },
    "documents.found": {
      text: "メールで見つかった書類 {count, plural, other {#件}}",
      params: ["count"],
    },
    "documents.unread": {
      text: "読み込み中のメール {count, plural, other {#件}}",
      params: ["count"],
    },
    "documents.default.to": { text: "それ以外の保存先: {folder}", params: ["folder"] },
    "documents.default.none": { text: "既定のフォルダはまだありません", params: [] },
    "documents.folder.default": { text: "既定のフォルダ", params: [] },
    "documents.folder.current": { text: "保存先: {folder}", params: ["folder"] },
    "documents.folder.choose": { text: "フォルダを選ぶ", params: [] },
    "documents.change": { text: "変更", params: [] },
    "documents.change.for": { text: "{kind}の保存先を変更", params: ["kind"] },
    "documents.save": { text: "すべて保存（{count, number}）", params: ["count"] },
    "documents.kind.invoice": { text: "請求書", params: [] },
    "documents.kind.payslip": { text: "給与明細", params: [] },
    "documents.kind.id": { text: "身分証", params: [] },
    "documents.kind.contract": { text: "契約書", params: [] },
    "documents.kind.ticket": { text: "チケット", params: [] },
    "documents.kind.other": { text: "その他", params: [] },
    "documents.kind.none": { text: "まだありません", params: [] },
    "documents.progress": {
      text: "{count, number} 件中 {saved, number} 件を保存済み",
      params: ["saved", "count"],
    },
    "documents.says.unsaved": {
      text: "{count, plural, other {#件}}の書類はGmailにしかありません。種類ごとの保存先に保存しておきます。",
      params: ["count"],
    },
    "documents.says.chooseFolder": {
      text: "{count, plural, other {#件}}の書類はGmailにしかありません。保存先を選んでください。保存しておきます。",
      params: ["count"],
    },
    "documents.says.allSaved": {
      text: "{count, number}件の書類はすべて保存済みです。対応は不要です。",
      params: ["count"],
    },
    "documents.says.reading": {
      text: "書類つきのメール{count, plural, other {#件}}を読んでいます。読み終えたものからここに表示します。",
      params: ["count"],
    },
    "documents.says.empty": {
      text: "まだ書類はありません。書類つきのメールが届くと、ここに表示します。",
      params: [],
    },
    "documents.says.noAccount": { text: "アカウントを接続すると、書類を探します。", params: [] },
    "documents.says.error": { text: "ドキュメントを読み込めませんでした。", params: [] },
    "documents.says.saved": {
      text: "{count, plural, other {#件}}の書類を保存しました。コピーなので、Gmailは変わっていません。",
      params: ["count"],
    },
    "documents.says.savedSome": {
      text: "{saved, number}件を保存しました。{failed, number}件は保存できませんでした。",
      params: ["saved", "failed"],
    },
    "documents.says.noFolder": { text: "先にフォルダを選んでください。", params: [] },
    "documents.says.failed": { text: "ドキュメントを保存できませんでした。", params: [] },
    "documents.says.busy": {
      text: "まだドキュメントを保存しています。少ししてからもう一度お試しください。",
      params: [],
    },
    "documents.says.folderFailed": {
      text: "このフォルダを保存できませんでした。もう一度選んでください。",
      params: [],
    },
    "documents.retry": { text: "もう一度試す", params: [] },
  },
} as const;
