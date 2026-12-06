/** The Waiting on you sheet: who an attention row counts, oldest first, per locale. Plain objects, so the catalogs can spread it in. */
export const waitingSheetMessages = {
  en: {
    "waiting.title.waiting": { text: "Waiting on you", params: [] },
    "waiting.title.deadlines": { text: "Deadlines", params: [] },
    "waiting.title.important": { text: "Important people", params: [] },
    "waiting.note": {
      text: "Oldest first. Names and subjects open in Gmail; I keep only the domain and the date.",
      params: [],
    },
    "waiting.group.older": { text: "More than a week", params: [] },
    "waiting.group.week": { text: "This week", params: [] },
    "waiting.group.today": { text: "Today", params: [] },
    "waiting.age.days": {
      text: "{count, plural, one {# day} other {# days}}",
      params: ["count"],
    },
    "waiting.age.hours": { text: "{count, number} h", params: ["count"] },
    "waiting.noDomain": { text: "A sender with no domain", params: [] },
    "waiting.open": { text: "Open {domain} in Gmail", params: ["domain"] },
    "waiting.empty.title": { text: "Nobody here needs you now.", params: [] },
    "waiting.empty.body": {
      text: "When someone writes and waits for you, they show here.",
      params: [],
    },
  },
  fr: {
    "waiting.title.waiting": { text: "Ils attendent votre réponse", params: [] },
    "waiting.title.deadlines": { text: "Échéances", params: [] },
    "waiting.title.important": { text: "Personnes importantes", params: [] },
    "waiting.note": {
      text: "Les plus anciens d’abord. Noms et objets s’ouvrent dans Gmail ; je ne garde que le domaine et la date.",
      params: [],
    },
    "waiting.group.older": { text: "Plus d’une semaine", params: [] },
    "waiting.group.week": { text: "Cette semaine", params: [] },
    "waiting.group.today": { text: "Aujourd’hui", params: [] },
    "waiting.age.days": {
      text: "{count, plural, one {# jour} other {# jours}}",
      params: ["count"],
    },
    "waiting.age.hours": { text: "{count, number} h", params: ["count"] },
    "waiting.noDomain": { text: "Un expéditeur sans domaine", params: [] },
    "waiting.open": { text: "Ouvrir {domain} dans Gmail", params: ["domain"] },
    "waiting.empty.title": { text: "Personne ici n’a besoin de vous.", params: [] },
    "waiting.empty.body": {
      text: "Quand quelqu’un vous écrit et attend, il apparaît ici.",
      params: [],
    },
  },
  ja: {
    "waiting.title.waiting": { text: "返信を待っている人", params: [] },
    "waiting.title.deadlines": { text: "期限", params: [] },
    "waiting.title.important": { text: "大切な人", params: [] },
    "waiting.note": {
      text: "古い順です。名前と件名は Gmail で開きます。保存するのはドメインと日付だけです。",
      params: [],
    },
    "waiting.group.older": { text: "1 週間以上前", params: [] },
    "waiting.group.week": { text: "今週", params: [] },
    "waiting.group.today": { text: "今日", params: [] },
    "waiting.age.days": { text: "{count, number} 日", params: ["count"] },
    "waiting.age.hours": { text: "{count, number} 時間", params: ["count"] },
    "waiting.noDomain": { text: "ドメインのない送信元", params: [] },
    "waiting.open": { text: "{domain} を Gmail で開く", params: ["domain"] },
    "waiting.empty.title": { text: "いま待っている人はいません。", params: [] },
    "waiting.empty.body": { text: "返信を待っている人がいると、ここに表示されます。", params: [] },
  },
} as const;
