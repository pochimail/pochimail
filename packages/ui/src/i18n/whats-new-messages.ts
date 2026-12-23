export const whatsNewMessages = {
  en: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.toast": {
      text: "Check done: {count, plural, one {# new email} other {# new emails}}",
      params: ["count"],
    },
    "new.toastAction": { text: "See what’s new", params: [] },
  },
  fr: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.toast": {
      text: "Vérification terminée : {count, plural, one {# nouvel email} other {# nouveaux emails}}",
      params: ["count"],
    },
    "new.toastAction": { text: "Voir les nouveautés", params: [] },
  },
  ja: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.toast": {
      text: "確認が完了しました：新着{count, plural, other {#件}}",
      params: ["count"],
    },
    "new.toastAction": { text: "新着を見る", params: [] },
  },
} as const;
