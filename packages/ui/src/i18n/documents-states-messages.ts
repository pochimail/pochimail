export const documentsStatesMessages = {
  en: {
    "documents.next.read.title": { text: "I read your email", params: [] },
    "documents.next.read.body": {
      text: "{count, plural, one {# email} other {# emails}} with a document left",
      params: ["count"],
    },
    "documents.empty.title": { text: "Your documents appear here", params: [] },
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
    "documents.default.again": { text: "選び直す…", params: [] },
    "documents.next.list.title": { text: "書類は月ごとに表示されます", params: [] },
  },
} as const;
