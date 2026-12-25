export const documentsStatesMessages = {
  en: {
    "documents.next.read.title": { text: "I read your email", params: [] },
    "documents.next.read.body": {
      text: "{count, plural, one {# email} other {# emails}} with a document left",
      params: ["count"],
    },
    "documents.next.issuers.title": { text: "Issuers appear, one row each", params: [] },
    "documents.next.issuers.body": { text: "One mark per month", params: [] },
    "documents.empty.title": { text: "Issuers appear here, one row each", params: [] },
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
    "documents.legend.how": { text: "Dashed months are only in email.", params: [] },
    "documents.reading.note": {
      text: "Saving waits until I finish reading, so nothing is saved twice.",
      params: [],
    },
    "documents.meanwhile.title": { text: "Meanwhile", params: [] },
    "documents.meanwhile.body": { text: "Check where files go.", params: [] },
    "documents.pane.empty.title": { text: "A document opens here", params: [] },
    "documents.pane.empty.body": { text: "Choose an issuer to see its files.", params: [] },
    "documents.issuers.empty.body": { text: "Choose another year or kind.", params: [] },
  },
  fr: {
    "documents.next.read.title": { text: "Je lis vos e-mails", params: [] },
    "documents.next.read.body": {
      text: "Encore {count, plural, one {# e-mail contenant un document} other {# e-mails contenant un document}}",
      params: ["count"],
    },
    "documents.next.issuers.title": {
      text: "Les émetteurs apparaissent, un par ligne",
      params: [],
    },
    "documents.next.issuers.body": { text: "Un repère par mois", params: [] },
    "documents.empty.title": { text: "Les émetteurs apparaîtront ici, un par ligne", params: [] },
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
    "documents.legend.how": {
      text: "Les mois en pointillés ne sont que dans les e-mails.",
      params: [],
    },
    "documents.reading.note": {
      text: "L’enregistrement commencera après la lecture, pour éviter les doublons.",
      params: [],
    },
    "documents.meanwhile.title": { text: "En attendant", params: [] },
    "documents.meanwhile.body": { text: "Vérifiez où vont les fichiers.", params: [] },
    "documents.pane.empty.title": { text: "Un document s’ouvre ici", params: [] },
    "documents.pane.empty.body": {
      text: "Choisissez un émetteur pour voir ses fichiers.",
      params: [],
    },
    "documents.issuers.empty.body": {
      text: "Choisissez une autre année ou un autre type.",
      params: [],
    },
  },
  ja: {
    "documents.next.read.title": { text: "メールを読んでいます", params: [] },
    "documents.next.read.body": {
      text: "書類付きのメールが残り{count, plural, other {#件}}",
      params: ["count"],
    },
    "documents.next.issuers.title": { text: "発行元が1行ずつ並びます", params: [] },
    "documents.next.issuers.body": { text: "月ごとに印が1つ付きます", params: [] },
    "documents.empty.title": { text: "発行元がここに1行ずつ並びます", params: [] },
    "documents.empty.body": {
      text: "メールに添付された請求書、給与明細、身分証、契約書、チケットがここに表示されます。",
      params: [],
    },
    "documents.error.body": { text: "読み込めるようになると、ここに表示されます。", params: [] },
    "documents.noAccount.title": { text: "アカウントを接続すると書類が表示されます", params: [] },
    "documents.noAccount.body": { text: "メールの添付ファイルを探します。", params: [] },
    "documents.default.again": { text: "選び直す…", params: [] },
    "documents.legend.how": { text: "点線の月はメール内にしかありません。", params: [] },
    "documents.reading.note": {
      text: "読み終えるまで保存は待ちます。同じものを二度保存しないためです。",
      params: [],
    },
    "documents.meanwhile.title": { text: "待っている間に", params: [] },
    "documents.meanwhile.body": { text: "ファイルの保存先を確認してください。", params: [] },
    "documents.pane.empty.title": { text: "ここに書類が開きます", params: [] },
    "documents.pane.empty.body": { text: "発行元を選ぶとファイルが表示されます。", params: [] },
    "documents.issuers.empty.body": { text: "別の年か種類を選んでください。", params: [] },
  },
} as const;
