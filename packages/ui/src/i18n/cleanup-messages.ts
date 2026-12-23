export const cleanupMessages = {
  en: {
    "cleanup.emails": {
      text: "{count, plural, one {# alert email, newsletter or promotion} other {# alert emails, newsletters and promotions}}",
      params: ["count"],
    },
    "cleanup.accounts": {
      text: "{count, plural, one {# account} other {# accounts}}",
      params: ["count"],
    },
    "cleanup.error": { text: "I couldn’t read your moves.", params: [] },
    "cleanup.pochi.title": {
      text: "{count, plural, =0 {Nothing to clear right now.} one {One move clears {emails, plural, one {# email} other {# emails}}. The rest stays.} =2 {Two moves clear {emails, number} emails. The rest stays.} =3 {Three moves clear {emails, number} emails. The rest stays.} other {# moves clear {emails, number} emails. The rest stays.}}",
      params: ["count", "emails"],
    },
    "cleanup.pochi.detail": {
      text: "Each move is one act you already know, on many senders, from the kinds I sort today: alerts, newsletters, promotions.",
      params: [],
    },
    "cleanup.bar.summary": { text: "What happens to the emails I sort", params: [] },
    "cleanup.bar.archive": { text: "archive", params: [] },
    "cleanup.bar.archive.note": {
      text: "to the Archive: out of the inbox, still searchable",
      params: [],
    },
    "cleanup.bar.unsubscribe": { text: "unsubscribe", params: [] },
    "cleanup.bar.unsubscribe.note": { text: "unsubscribe, then archive", params: [] },
    "cleanup.bar.trash": { text: "Trash", params: [] },
    "cleanup.bar.trash.note": { text: "to the provider’s Trash, after you approve", params: [] },
    "cleanup.bar.call": { text: "your call", params: [] },
    "cleanup.bar.call.note": { text: "you open these sometimes", params: [] },
    "cleanup.bar.stays": { text: "stay", params: [] },
    "cleanup.bar.stays.note": { text: "you chose Keep, or I protect them", params: [] },
    "cleanup.moves.title": {
      text: "{count, plural, one {One move} =2 {Two moves, biggest first} =3 {Three moves, biggest first} other {# moves, biggest first}}",
      params: ["count"],
    },
    "cleanup.moves.note": {
      text: "Nothing changes until you confirm. Undo for 30 days, in Activity.",
      params: [],
    },
    "cleanup.move.archive": {
      text: "Archive {count, plural, one {# alert email} other {# alert emails}}",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "Archive {count, plural, one {# newsletter email} other {# newsletter emails}} you never open",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "Leave {count, plural, one {# newsletter} other {# newsletters}} you never open",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "Move {count, plural, one {# promotion} other {# promotions}} you never open to the Trash",
      params: ["count"],
    },
    "cleanup.move.rule": { text: "never opened, sure of the kind", params: [] },
    "cleanup.move.unsubscribeThen": {
      text: "Unsubscribe, then archive {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "cleanup.move.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "cleanup.move.review": {
      text: "Review {count, plural, one {# sender} other {# senders}}",
      params: ["count"],
    },
    "cleanup.documents.title": {
      text: "Save {count, plural, one {# document} other {# documents}} only in your email",
      params: ["count"],
    },
    "cleanup.documents.detail": {
      text: "To your folders · nothing leaves the inbox",
      params: [],
    },
    "cleanup.documents.unit": {
      text: "{count, plural, one {document} other {documents}}",
      params: ["count"],
    },
    "cleanup.documents.open": { text: "Open in Documents", params: [] },
    "cleanup.call.title": {
      text: "Your call: {count, plural, one {# email} other {# emails}} from senders you open now and then",
      params: ["count"],
    },
    "cleanup.call.detail": {
      text: "I won’t guess; go through them biggest first.",
      params: [],
    },
    "cleanup.call.start": { text: "Start", params: [] },
  },
  fr: {
    "cleanup.emails": {
      text: "{count, plural, one {# email d’alerte, infolettre ou promotion} other {# emails d’alerte, infolettres et promotions}}",
      params: ["count"],
    },
    "cleanup.accounts": {
      text: "{count, plural, one {# compte} other {# comptes}}",
      params: ["count"],
    },
    "cleanup.error": { text: "Je n’ai pas pu lire vos rangements.", params: [] },
    "cleanup.pochi.title": {
      text: "{count, plural, =0 {Rien à ranger pour l’instant.} one {Un rangement libère {emails, plural, one {# email} other {# emails}}. Le reste ne bouge pas.} =2 {Deux rangements libèrent {emails, number} emails. Le reste ne bouge pas.} =3 {Trois rangements libèrent {emails, number} emails. Le reste ne bouge pas.} other {# rangements libèrent {emails, number} emails. Le reste ne bouge pas.}}",
      params: ["count", "emails"],
    },
    "cleanup.pochi.detail": {
      text: "Chaque rangement est un geste que vous connaissez déjà, sur beaucoup d’expéditeurs, parmi ce que je trie aujourd’hui : alertes, infolettres, promotions.",
      params: [],
    },
    "cleanup.bar.summary": { text: "Ce que deviennent les emails que je trie", params: [] },
    "cleanup.bar.archive": { text: "archiver", params: [] },
    "cleanup.bar.archive.note": {
      text: "aux archives : hors de la boîte de réception, toujours trouvables",
      params: [],
    },
    "cleanup.bar.unsubscribe": { text: "se désabonner", params: [] },
    "cleanup.bar.unsubscribe.note": { text: "se désabonner, puis archiver", params: [] },
    "cleanup.bar.trash": { text: "corbeille", params: [] },
    "cleanup.bar.trash.note": {
      text: "dans la corbeille du fournisseur, après votre accord",
      params: [],
    },
    "cleanup.bar.call": { text: "à vous de décider", params: [] },
    "cleanup.bar.call.note": { text: "vous les ouvrez parfois", params: [] },
    "cleanup.bar.stays": { text: "restent", params: [] },
    "cleanup.bar.stays.note": {
      text: "vous avez choisi Garder, ou je les protège",
      params: [],
    },
    "cleanup.moves.title": {
      text: "{count, plural, one {Un rangement} =2 {Deux rangements, les plus gros d’abord} =3 {Trois rangements, les plus gros d’abord} other {# rangements, les plus gros d’abord}}",
      params: ["count"],
    },
    "cleanup.moves.note": {
      text: "Rien ne change avant votre confirmation. Annulable 30 jours, dans Activité.",
      params: [],
    },
    "cleanup.move.archive": {
      text: "Archiver {count, plural, one {# email d’alerte} other {# emails d’alerte}}",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "Archiver {count, plural, one {# infolettre jamais ouverte} other {# infolettres jamais ouvertes}}",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "Quitter {count, plural, one {# infolettre} other {# infolettres}} jamais ouvertes",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "Mettre {count, plural, one {# promotion jamais ouverte} other {# promotions jamais ouvertes}} à la corbeille",
      params: ["count"],
    },
    "cleanup.move.rule": { text: "jamais ouverts, type certain", params: [] },
    "cleanup.move.unsubscribeThen": {
      text: "Se désabonner, puis archiver {count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "cleanup.move.emails": {
      text: "{count, plural, one {email} other {emails}}",
      params: ["count"],
    },
    "cleanup.move.review": {
      text: "Voir {count, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count"],
    },
    "cleanup.documents.title": {
      text: "Enregistrer {count, plural, one {# document} other {# documents}} présents seulement dans vos emails",
      params: ["count"],
    },
    "cleanup.documents.detail": {
      text: "Dans vos dossiers · rien ne quitte la boîte de réception",
      params: [],
    },
    "cleanup.documents.unit": {
      text: "{count, plural, one {document} other {documents}}",
      params: ["count"],
    },
    "cleanup.documents.open": { text: "Ouvrir dans Documents", params: [] },
    "cleanup.call.title": {
      text: "À vous de décider : {count, plural, one {# email} other {# emails}} d’expéditeurs que vous ouvrez de temps en temps",
      params: ["count"],
    },
    "cleanup.call.detail": {
      text: "Je ne devine pas ; passez-les en revue, les plus gros d’abord.",
      params: [],
    },
    "cleanup.call.start": { text: "Commencer", params: [] },
  },
  ja: {
    "cleanup.emails": {
      text: "通知・ニュースレター・プロモーション{count, number}件",
      params: ["count"],
    },
    "cleanup.accounts": { text: "{count, number}個のアカウント", params: ["count"] },
    "cleanup.error": { text: "片付けの候補を読み込めませんでした。", params: [] },
    "cleanup.pochi.title": {
      text: "{count, plural, =0 {今は片付けるものがありません。} other {#つの片付けで{emails, number}件のメールが片付きます。残りはそのままです。}}",
      params: ["count", "emails"],
    },
    "cleanup.pochi.detail": {
      text: "どの片付けも、すでにご存じの操作を多くの送信者にまとめて行うものです。対象は今仕分けている種類（通知、ニュースレター、プロモーション）です。",
      params: [],
    },
    "cleanup.bar.summary": { text: "仕分けたメールがどうなるか", params: [] },
    "cleanup.bar.archive": { text: "アーカイブ", params: [] },
    "cleanup.bar.archive.note": {
      text: "アーカイブへ：受信トレイから外れ、検索はできます",
      params: [],
    },
    "cleanup.bar.unsubscribe": { text: "配信停止", params: [] },
    "cleanup.bar.unsubscribe.note": { text: "配信停止してからアーカイブ", params: [] },
    "cleanup.bar.trash": { text: "ゴミ箱", params: [] },
    "cleanup.bar.trash.note": { text: "承認後、プロバイダのゴミ箱へ", params: [] },
    "cleanup.bar.call": { text: "あなたが決める", params: [] },
    "cleanup.bar.call.note": { text: "ときどき開く送信者", params: [] },
    "cleanup.bar.stays": { text: "残る", params: [] },
    "cleanup.bar.stays.note": { text: "残すと決めたもの、または私が保護しているもの", params: [] },
    "cleanup.moves.title": {
      text: "{count, plural, other {#つの片付け（大きい順）}}",
      params: ["count"],
    },
    "cleanup.moves.note": {
      text: "確認するまで何も変わりません。30日間、アクティビティから取り消せます。",
      params: [],
    },
    "cleanup.move.archive": {
      text: "通知メール{count, number}件をアーカイブ",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "開かないニュースレターのメール{count, number}件をアーカイブ",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "開かないニュースレター{count, number}件の配信を停止",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "開かないプロモーション{count, number}件をゴミ箱へ",
      params: ["count"],
    },
    "cleanup.move.rule": { text: "一度も開いておらず、種類が確実", params: [] },
    "cleanup.move.unsubscribeThen": {
      text: "配信停止してから{count, number}件のメールをアーカイブ",
      params: ["count"],
    },
    "cleanup.move.emails": { text: "{count, plural, other {件}}", params: ["count"] },
    "cleanup.move.review": { text: "{count, number}人の送信者を確認", params: ["count"] },
    "cleanup.documents.title": {
      text: "メールにしかない書類{count, number}件を保存",
      params: ["count"],
    },
    "cleanup.documents.detail": {
      text: "あなたのフォルダへ・受信トレイからは何も消えません",
      params: [],
    },
    "cleanup.documents.unit": { text: "{count, plural, other {件}}", params: ["count"] },
    "cleanup.documents.open": { text: "書類で開く", params: [] },
    "cleanup.call.title": {
      text: "あなたが決める：ときどき開く送信者からのメール{count, number}件",
      params: ["count"],
    },
    "cleanup.call.detail": {
      text: "推測はしません。大きい順に確認してください。",
      params: [],
    },
    "cleanup.call.start": { text: "始める", params: [] },
  },
} as const;
