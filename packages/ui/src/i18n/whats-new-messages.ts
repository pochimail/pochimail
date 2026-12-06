/** What is new since the last check: the Overview's headline and ledger, the sidebar's "+n" and the done toast, per locale. */
export const whatsNewMessages = {
  en: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.title": {
      text: "Done. {count, plural, one {# email came} other {# emails came}} in since your last check.",
      params: ["count"],
    },
    "new.people": {
      text: "{count, plural, one {# is from a person.} other {# are from people.}}",
      params: ["count"],
    },
    "new.see": { text: "See the {count, number} new in {section}", params: ["count", "section"] },
    "new.ledger": { text: "New since your last check", params: [] },
    "new.since": { text: "since {when}", params: ["when"] },
    "new.unsorted": { text: "Still being sorted", params: [] },
    "new.toast": {
      text: "Check done: {count, plural, one {# new email} other {# new emails}}",
      params: ["count"],
    },
    "new.toastAction": { text: "See what’s new", params: [] },
  },
  fr: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.title": {
      text: "Terminé. {count, plural, one {# email est arrivé} other {# emails sont arrivés}} depuis la dernière vérification.",
      params: ["count"],
    },
    "new.people": {
      text: "{count, plural, one {# vient d’une personne.} other {# viennent de personnes.}}",
      params: ["count"],
    },
    "new.see": {
      text: "Voir {count, plural, one {le nouveau} other {les # nouveaux}} dans {section}",
      params: ["count", "section"],
    },
    "new.ledger": { text: "Nouveau depuis la dernière vérification", params: [] },
    "new.since": { text: "depuis {when}", params: ["when"] },
    "new.unsorted": { text: "En cours de tri", params: [] },
    "new.toast": {
      text: "Vérification terminée : {count, plural, one {# nouvel email} other {# nouveaux emails}}",
      params: ["count"],
    },
    "new.toastAction": { text: "Voir les nouveautés", params: [] },
  },
  ja: {
    "new.badge": { text: "+{count, number}", params: ["count"] },
    "new.title": {
      text: "完了しました。前回の確認から{count, plural, other {#件}}のメールが届きました。",
      params: ["count"],
    },
    "new.people": {
      text: "{count, plural, other {#件は人からのメールです。}}",
      params: ["count"],
    },
    "new.see": { text: "{section}の新着{count, number}件を見る", params: ["count", "section"] },
    "new.ledger": { text: "前回の確認からの新着", params: [] },
    "new.since": { text: "{when}以降", params: ["when"] },
    "new.unsorted": { text: "仕分け中", params: [] },
    "new.toast": {
      text: "確認が完了しました：新着{count, plural, other {#件}}",
      params: ["count"],
    },
    "new.toastAction": { text: "新着を見る", params: [] },
  },
} as const;
