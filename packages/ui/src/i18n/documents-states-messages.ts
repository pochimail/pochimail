export const documentsStatesMessages = {
  en: {
    "documents.next.read.title": { text: "I read your email", params: [] },
    "documents.next.read.body": {
      text: "{count, plural, one {# email} other {# emails}} with a document left",
      params: ["count"],
    },
    "documents.empty.title": { text: "Your documents appear here", params: [] },
    "documents.empty.body": {
      text: "Invoices, payslips, IDs, contracts and tickets attached to email show here.",
      params: [],
    },
    "documents.error.body": { text: "They’ll show here once I can read them.", params: [] },
    "documents.noAccount.title": {
      text: "Documents appear once an account is connected",
      params: [],
    },
    "documents.noAccount.body": { text: "I look for attachments in your email.", params: [] },
    "documents.default.again": { text: "Choose again…", params: [] },
    "documents.next.list.title": { text: "Documents show by month", params: [] },
  },
  fr: {
    "documents.next.read.title": { text: "Je lis vos e-mails", params: [] },
    "documents.next.read.body": {
      text: "Encore {count, plural, one {# e-mail contenant un document} other {# e-mails contenant un document}}",
      params: ["count"],
    },
    "documents.empty.title": { text: "Vos documents s’affichent ici", params: [] },
    "documents.empty.body": {
      text: "Les factures, bulletins de paie, pièces d’identité, contrats et billets reçus par e-mail s’affichent ici.",
      params: [],
    },
    "documents.error.body": { text: "Ils s’afficheront dès que je pourrai les lire.", params: [] },
    "documents.noAccount.title": {
      text: "Connectez un compte pour voir vos documents",
      params: [],
    },
    "documents.noAccount.body": {
      text: "Je cherche les pièces jointes de vos e-mails.",
      params: [],
    },
    "documents.default.again": { text: "Choisir à nouveau…", params: [] },
    "documents.next.list.title": { text: "Les documents s’affichent par mois", params: [] },
  },
  ja: {
    "documents.next.read.title": { text: "メールを読んでいます", params: [] },
    "documents.next.read.body": {
      text: "書類付きのメールが残り{count, plural, other {#件}}",
      params: ["count"],
    },
    "documents.empty.title": { text: "書類はここに表示されます", params: [] },
    "documents.empty.body": {
      text: "メールに添付された請求書、給与明細、身分証、契約書、チケットがここに表示されます。",
      params: [],
    },
    "documents.error.body": { text: "読み込めるようになると、ここに表示されます。", params: [] },
    "documents.noAccount.title": { text: "アカウントを接続すると書類が表示されます", params: [] },
    "documents.noAccount.body": { text: "メールの添付ファイルを探します。", params: [] },
    "documents.default.again": { text: "選び直す…", params: [] },
    "documents.next.list.title": { text: "書類は月ごとに表示されます", params: [] },
  },
} as const;
