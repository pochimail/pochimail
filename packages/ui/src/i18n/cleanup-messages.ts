export const cleanupMessages = {
  en: {
    "cleanup.emails": {
      text: "{count, plural, one {# email} other {# emails}}",
      params: ["count"],
    },
    "cleanup.error": { text: "I couldn’t read your moves.", params: [] },
    "cleanup.pochi.title": {
      text: "{emails, plural, =0 {Nothing to clear right now} one {# email to clear} other {# emails to clear}}",
      params: ["emails"],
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
    "cleanup.bar.call": { text: "your choice", params: [] },
    "cleanup.bar.call.note": { text: "you open these sometimes", params: [] },
    "cleanup.bar.stays": { text: "kept", params: [] },
    "cleanup.bar.stays.note": { text: "you chose Keep, or I protect them", params: [] },
    "cleanup.moves.title": { text: "Moves", params: [] },
    "cleanup.moves.note": { text: "Undo for 30 days", params: [] },
    "cleanup.move.archive": {
      text: "Archive {count, plural, one {# alert email} other {# alert emails}}",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "Archive {count, plural, one {# newsletter email} other {# newsletter emails}} you never open",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "Unsubscribe from {count, plural, one {# newsletter} other {# newsletters}} you never open",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "Move {count, plural, one {# promotion} other {# promotions}} you never open to the Trash",
      params: ["count"],
    },
    "cleanup.move.rule": {
      text: "{count, plural, one {# sender} other {# senders}}, never opened",
      params: ["count"],
    },
    "cleanup.move.unsubscribeThen": {
      text: "Then archive {count, plural, one {# email} other {# emails}}",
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
      text: "Save {count, plural, one {# document} other {# documents}}",
      params: ["count"],
    },
    "cleanup.documents.detail": { text: "Only in your email", params: [] },
    "cleanup.documents.unit": {
      text: "{count, plural, one {document} other {documents}}",
      params: ["count"],
    },
    "cleanup.documents.open": { text: "Open in Documents", params: [] },
    "cleanup.call.title": {
      text: "{count, plural, one {# email} other {# emails}} to check",
      params: ["count"],
    },
    "cleanup.call.detail": { text: "{type}, sometimes opened", params: ["type"] },
    "cleanup.call.start": { text: "Review", params: [] },
  },
  fr: {
    "cleanup.emails": {
      text: "{count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "cleanup.error": { text: "Je n’ai pas pu charger les actions proposées.", params: [] },
    "cleanup.pochi.title": {
      text: "{emails, plural, =0 {Rien à nettoyer pour le moment} one {# e-mail à nettoyer} other {# e-mails à nettoyer}}",
      params: ["emails"],
    },
    "cleanup.bar.summary": { text: "Ce que deviennent les e-mails triés", params: [] },
    "cleanup.bar.archive": { text: "archiver", params: [] },
    "cleanup.bar.archive.note": {
      text: "dans les archives : hors de la boîte de réception, toujours consultables",
      params: [],
    },
    "cleanup.bar.unsubscribe": { text: "se désabonner", params: [] },
    "cleanup.bar.unsubscribe.note": { text: "se désabonner, puis archiver", params: [] },
    "cleanup.bar.trash": { text: "corbeille", params: [] },
    "cleanup.bar.trash.note": {
      text: "dans la corbeille de votre boîte de messagerie, après votre accord",
      params: [],
    },
    "cleanup.bar.call": { text: "à vous de décider", params: [] },
    "cleanup.bar.call.note": { text: "vous les ouvrez de temps en temps", params: [] },
    "cleanup.bar.stays": { text: "conservés", params: [] },
    "cleanup.bar.stays.note": {
      text: "à votre demande, ou parce que je les protège",
      params: [],
    },
    "cleanup.moves.title": { text: "Actions", params: [] },
    "cleanup.moves.note": { text: "Annulation possible pendant 30 jours", params: [] },
    "cleanup.move.archive": {
      text: "Archiver {count, plural, one {# e-mail d’alerte} other {# e-mails d’alerte}}",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "Archiver {count, plural, one {# lettre d’information jamais lue} other {# lettres d’information jamais lues}}",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "Se désabonner de {count, plural, one {# lettre d’information jamais lue} other {# lettres d’information jamais lues}}",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "Mettre à la corbeille {count, plural, one {# promotion jamais lue} other {# promotions jamais lues}}",
      params: ["count"],
    },
    "cleanup.move.rule": {
      text: "{count, plural, one {# expéditeur que vous ne lisez jamais} other {# expéditeurs que vous ne lisez jamais}}",
      params: ["count"],
    },
    "cleanup.move.unsubscribeThen": {
      text: "Puis archiver {count, plural, one {# e-mail} other {# e-mails}}",
      params: ["count"],
    },
    "cleanup.move.emails": {
      text: "{count, plural, one {e-mail} other {e-mails}}",
      params: ["count"],
    },
    "cleanup.move.review": {
      text: "Voir {count, plural, one {# expéditeur} other {# expéditeurs}}",
      params: ["count"],
    },
    "cleanup.documents.title": {
      text: "Enregistrer {count, plural, one {# document} other {# documents}}",
      params: ["count"],
    },
    "cleanup.documents.detail": { text: "Présents uniquement dans vos e-mails", params: [] },
    "cleanup.documents.unit": {
      text: "{count, plural, one {document} other {documents}}",
      params: ["count"],
    },
    "cleanup.documents.open": { text: "Ouvrir dans Documents", params: [] },
    "cleanup.call.title": {
      text: "{count, plural, one {# e-mail à vérifier} other {# e-mails à vérifier}}",
      params: ["count"],
    },
    "cleanup.call.detail": { text: "{type}, ouverts de temps en temps", params: ["type"] },
    "cleanup.call.start": { text: "Vérifier", params: [] },
  },
  ja: {
    "cleanup.emails": { text: "メール{count, number}件", params: ["count"] },
    "cleanup.error": { text: "操作の候補を読み込めませんでした。", params: [] },
    "cleanup.pochi.title": {
      text: "{emails, plural, =0 {今は整理するものがありません} other {整理できるメールが#件あります}}",
      params: ["emails"],
    },
    "cleanup.bar.summary": { text: "仕分けたメールの扱い", params: [] },
    "cleanup.bar.archive": { text: "アーカイブ", params: [] },
    "cleanup.bar.archive.note": {
      text: "アーカイブへ移動。受信トレイから消えますが、検索できます",
      params: [],
    },
    "cleanup.bar.unsubscribe": { text: "配信停止", params: [] },
    "cleanup.bar.unsubscribe.note": { text: "配信停止してからアーカイブ", params: [] },
    "cleanup.bar.trash": { text: "ゴミ箱", params: [] },
    "cleanup.bar.trash.note": { text: "承認後、プロバイダーのゴミ箱へ移動", params: [] },
    "cleanup.bar.call": { text: "要判断", params: [] },
    "cleanup.bar.call.note": { text: "ときどき開いているメール", params: [] },
    "cleanup.bar.stays": { text: "残すもの", params: [] },
    "cleanup.bar.stays.note": {
      text: "「残す」を選んだもの、または私が保護しているもの",
      params: [],
    },
    "cleanup.moves.title": { text: "操作", params: [] },
    "cleanup.moves.note": { text: "30日間は元に戻せます", params: [] },
    "cleanup.move.archive": {
      text: "通知メール{count, number}件をアーカイブ",
      params: ["count"],
    },
    "cleanup.move.archiveNewsletters": {
      text: "開いていないニュースレター{count, number}件をアーカイブ",
      params: ["count"],
    },
    "cleanup.move.unsubscribe": {
      text: "開いていないニュースレター{count, number}件の配信を停止",
      params: ["count"],
    },
    "cleanup.move.trash": {
      text: "開いていないプロモーション{count, number}件をゴミ箱へ移動",
      params: ["count"],
    },
    "cleanup.move.rule": { text: "未開封の送信元{count, number}件", params: ["count"] },
    "cleanup.move.unsubscribeThen": {
      text: "続けてメール{count, number}件をアーカイブ",
      params: ["count"],
    },
    "cleanup.move.emails": { text: "{count, plural, other {件}}", params: ["count"] },
    "cleanup.move.review": { text: "送信元{count, number}件を確認", params: ["count"] },
    "cleanup.documents.title": { text: "書類{count, number}件を保存", params: ["count"] },
    "cleanup.documents.detail": { text: "メールにしかありません", params: [] },
    "cleanup.documents.unit": { text: "{count, plural, other {件}}", params: ["count"] },
    "cleanup.documents.open": { text: "「書類」で開く", params: [] },
    "cleanup.call.title": { text: "確認するメール{count, number}件", params: ["count"] },
    "cleanup.call.detail": { text: "{type}、ときどき開いています", params: ["type"] },
    "cleanup.call.start": { text: "確認", params: [] },
  },
} as const;
