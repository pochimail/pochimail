export const documentsOtherMessages = {
  en: {
    "documents.other.hide": {
      text: "Hide {count, plural, one {# small picture} other {# small pictures}}",
      params: ["count"],
    },
    "documents.other.confirm.title": {
      text: "Hide {count, plural, one {# small picture} other {# small pictures}}?",
      params: ["count"],
    },
    "documents.other.confirm.note": {
      text: "They leave these counts. Nothing changes in your email or folders.",
      params: [],
    },
    "documents.other.hidden": {
      text: "{count, plural, one {# small picture} other {# small pictures}} hidden.",
      params: ["count"],
    },
    "documents.other.show": { text: "Show them again", params: [] },
    "documents.other.failed": { text: "I could not do that. Nothing changed.", params: [] },
  },
  fr: {
    "documents.other.hide": {
      text: "Masquer {count, plural, one {# petite image} other {# petites images}}",
      params: ["count"],
    },
    "documents.other.confirm.title": {
      text: "Masquer {count, plural, one {# petite image} other {# petites images}} ?",
      params: ["count"],
    },
    "documents.other.confirm.note": {
      text: "Elles ne seront plus comptées. Rien ne change dans vos e-mails ni dans vos dossiers.",
      params: [],
    },
    "documents.other.hidden": {
      text: "{count, plural, one {# petite image masquée} other {# petites images masquées}}.",
      params: ["count"],
    },
    "documents.other.show": { text: "Les réafficher", params: [] },
    "documents.other.failed": { text: "L’opération a échoué. Rien n’a changé.", params: [] },
  },
  ja: {
    "documents.other.hide": { text: "小さな画像{count, number}件を非表示", params: ["count"] },
    "documents.other.confirm.title": {
      text: "小さな画像{count, number}件を非表示にしますか？",
      params: ["count"],
    },
    "documents.other.confirm.note": {
      text: "件数に含めなくなります。メールやフォルダは変わりません。",
      params: [],
    },
    "documents.other.hidden": {
      text: "小さな画像{count, number}件を非表示にしました。",
      params: ["count"],
    },
    "documents.other.show": { text: "再表示", params: [] },
    "documents.other.failed": { text: "できませんでした。何も変わっていません。", params: [] },
  },
} as const;
