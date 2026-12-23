export const cleanupReadingMessages = {
  en: {
    "cleanup.read": {
      text: "{count, plural, one {# email read so far} other {# emails read so far}}",
      params: ["count"],
    },
    "cleanup.reading.title": {
      text: "Moves are taking shape: {count, plural, one {# email} other {# emails}} read so far.",
      params: ["count"],
    },
    "cleanup.reading.detail": {
      text: "The bar grows as I read. Moves appear when I’m sure of them; I suggest nothing until the read ends.",
      params: [],
    },
    "cleanup.paused.title": {
      text: "Reading is paused: {count, plural, one {# email} other {# emails}} read so far.",
      params: ["count"],
    },
    "cleanup.paused.detail": {
      text: "Moves wait until the read ends. Resume it whenever you like.",
      params: [],
    },
    "cleanup.stopped.title": { text: "The read stopped before the end.", params: [] },
    "cleanup.stopped.detail": { text: "The moves below count only what I read.", params: [] },
    "cleanup.bar.unread": { text: "not read yet", params: [] },
    "cleanup.bar.unread.unknown": { text: "the rest", params: [] },
    "cleanup.moves.shaping": { text: "Taking shape", params: [] },
    "cleanup.move.wait": { text: "Wait", params: [] },
    "cleanup.mast.loading": { text: "Looking over your moves.", params: [] },
    "cleanup.next.read": { text: "When the read ends", params: [] },
    "cleanup.next.read.settled": { text: "Moves are settled", params: [] },
    "cleanup.next.read.settled.detail": {
      text: "Biggest first, each one act on many senders",
      params: [],
    },
    "cleanup.next.read.review": { text: "You review a move", params: [] },
    "cleanup.next.read.review.detail": { text: "Every sender listed; set any to Keep", params: [] },
    "cleanup.next.read.undo": { text: "You confirm, then Undo is there", params: [] },
    "cleanup.next.read.undo.detail": { text: "For 30 days, in Activity", params: [] },
  },
  fr: {
    "cleanup.read": {
      text: "{count, plural, one {# email lu} other {# emails lus}} jusqu’ici",
      params: ["count"],
    },
    "cleanup.reading.title": {
      text: "Les rangements prennent forme : {count, plural, one {# email lu} other {# emails lus}} jusqu’ici.",
      params: ["count"],
    },
    "cleanup.reading.detail": {
      text: "La barre grandit à mesure que je lis. Les rangements apparaissent quand j’en suis sûr ; je ne propose rien avant la fin de la lecture.",
      params: [],
    },
    "cleanup.paused.title": {
      text: "Lecture en pause : {count, plural, one {# email lu} other {# emails lus}} jusqu’ici.",
      params: ["count"],
    },
    "cleanup.paused.detail": {
      text: "Les rangements attendent la fin de la lecture. Reprenez-la quand vous voulez.",
      params: [],
    },
    "cleanup.stopped.title": { text: "La lecture s’est arrêtée avant la fin.", params: [] },
    "cleanup.stopped.detail": {
      text: "Les rangements ci-dessous ne comptent que ce que j’ai lu.",
      params: [],
    },
    "cleanup.bar.unread": { text: "pas encore lus", params: [] },
    "cleanup.bar.unread.unknown": { text: "le reste", params: [] },
    "cleanup.moves.shaping": { text: "En train de prendre forme", params: [] },
    "cleanup.move.wait": { text: "Patienter", params: [] },
    "cleanup.mast.loading": { text: "Je regarde vos rangements.", params: [] },
    "cleanup.next.read": { text: "Quand la lecture se termine", params: [] },
    "cleanup.next.read.settled": { text: "Les rangements sont prêts", params: [] },
    "cleanup.next.read.settled.detail": {
      text: "Les plus gros d’abord, un geste sur beaucoup d’expéditeurs",
      params: [],
    },
    "cleanup.next.read.review": { text: "Vous passez un rangement en revue", params: [] },
    "cleanup.next.read.review.detail": {
      text: "Chaque expéditeur listé ; passez-en sur Conserver",
      params: [],
    },
    "cleanup.next.read.undo": {
      text: "Vous confirmez, puis l’annulation reste possible",
      params: [],
    },
    "cleanup.next.read.undo.detail": { text: "Pendant 30 jours, dans Activité", params: [] },
  },
  ja: {
    "cleanup.read": { text: "これまでに{count, number}件を読みました", params: ["count"] },
    "cleanup.reading.title": {
      text: "片付けの候補をまとめています：これまでに{count, number}件を読みました。",
      params: ["count"],
    },
    "cleanup.reading.detail": {
      text: "読むにつれてバーが伸びます。確実になったものから候補が現れます。読み終わるまで何も提案しません。",
      params: [],
    },
    "cleanup.paused.title": {
      text: "読み込みを一時停止中：これまでに{count, number}件を読みました。",
      params: ["count"],
    },
    "cleanup.paused.detail": {
      text: "片付けは読み終わるまで待機します。いつでも再開できます。",
      params: [],
    },
    "cleanup.stopped.title": { text: "読み込みが途中で止まりました。", params: [] },
    "cleanup.stopped.detail": { text: "下の片付けは、読んだ分だけを数えています。", params: [] },
    "cleanup.bar.unread": { text: "まだ読んでいない", params: [] },
    "cleanup.bar.unread.unknown": { text: "残り", params: [] },
    "cleanup.moves.shaping": { text: "まとめ中", params: [] },
    "cleanup.move.wait": { text: "待機中", params: [] },
    "cleanup.mast.loading": { text: "片付けの候補を確認しています。", params: [] },
    "cleanup.next.read": { text: "読み終わったら", params: [] },
    "cleanup.next.read.settled": { text: "片付けが決まります", params: [] },
    "cleanup.next.read.settled.detail": {
      text: "大きい順に、多くの送信者へひとつの操作",
      params: [],
    },
    "cleanup.next.read.review": { text: "片付けを確認します", params: [] },
    "cleanup.next.read.review.detail": {
      text: "送信者をすべて表示。どれでも「残す」にできます",
      params: [],
    },
    "cleanup.next.read.undo": { text: "確認したあとも取り消せます", params: [] },
    "cleanup.next.read.undo.detail": { text: "30日間、アクティビティから", params: [] },
  },
} as const;
