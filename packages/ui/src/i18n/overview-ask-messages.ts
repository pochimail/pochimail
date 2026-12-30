export const overviewAskMessages = {
  en: {
    "overview.ask.unsubscribe.title": {
      text: "Unsubscribe from {sender}?",
      params: ["sender"],
    },
    "overview.ask.unsubscribe.detail": {
      text: "You never opened its {count, plural, one {# email} other {# emails}}. If this fails or it keeps writing, I archive the new ones. Unsubscribing can’t be undone.",
      params: ["count"],
    },
    "overview.ask.unsubscribe.action": {
      text: "Unsubscribe and archive {count, number}",
      params: ["count"],
    },
    "overview.ask.archive.title": {
      text: "Archive {sender} from now on?",
      params: ["sender"],
    },
    "overview.ask.archive.detail": {
      text: "You never opened its {count, plural, one {# email} other {# emails}}, and it has no way to unsubscribe.",
      params: ["count"],
    },
    "overview.ask.archive.action": {
      text: "Archive {count, number} and new ones",
      params: ["count"],
    },
    "overview.ask.keep": {
      text: "Keep",
      params: [],
    },
    "overview.ask.offline": {
      text: "You’re offline, so nothing changed.",
      params: [],
    },
    "overview.ask.error": {
      text: "That didn’t work. Activity shows what changed.",
      params: [],
    },
    "overview.asked.unsubscribed.title": {
      text: "Unsubscribed from {sender}",
      params: ["sender"],
    },
    "overview.asked.failed.title": {
      text: "I couldn’t unsubscribe from {sender}",
      params: ["sender"],
    },
    "overview.asked.failed.detail": {
      text: "{count, plural, one {# email archived.} other {# emails archived.}} I’ll archive the new ones too.",
      params: ["count"],
    },
    "overview.asked.archived.title": {
      text: "Archiving {sender} from now on",
      params: ["sender"],
    },
    "overview.asked.detail": {
      text: "{count, plural, one {# email archived.} other {# emails archived.}}",
      params: ["count"],
    },
    "overview.asked.kept": {
      text: "Kept {sender}.",
      params: ["sender"],
    },
    "overview.asked.undo": {
      text: "Undo archive",
      params: [],
    },
    "overview.stillWrites.title": {
      text: "{sender} still writes",
      params: ["sender"],
    },
    "overview.stillWrites.detail": {
      text: "I archive its new emails.",
      params: [],
    },
    "overview.stillWrites.stop": {
      text: "Stop archiving…",
      params: [],
    },
  },
  fr: {
    "overview.ask.unsubscribe.title": {
      text: "Se désabonner de {sender} ?",
      params: ["sender"],
    },
    "overview.ask.unsubscribe.detail": {
      text: "Vous n’avez jamais ouvert {count, plural, one {son # e-mail} other {ses # e-mails}}. Si cela échoue ou s’il continue d’écrire, j’archive les nouveaux. Le désabonnement est définitif.",
      params: ["count"],
    },
    "overview.ask.unsubscribe.action": {
      text: "Se désabonner et archiver {count, number}",
      params: ["count"],
    },
    "overview.ask.archive.title": {
      text: "Archiver {sender} désormais ?",
      params: ["sender"],
    },
    "overview.ask.archive.detail": {
      text: "Vous n’avez jamais ouvert {count, plural, one {son # e-mail} other {ses # e-mails}}, et il ne propose aucun désabonnement.",
      params: ["count"],
    },
    "overview.ask.archive.action": {
      text: "Archiver {count, number} et les suivants",
      params: ["count"],
    },
    "overview.ask.keep": {
      text: "Conserver",
      params: [],
    },
    "overview.ask.offline": {
      text: "Vous êtes hors ligne, rien n’a changé.",
      params: [],
    },
    "overview.ask.error": {
      text: "Cela n’a pas fonctionné. Activité montre ce qui a changé.",
      params: [],
    },
    "overview.asked.unsubscribed.title": {
      text: "Désabonnement de {sender} effectué",
      params: ["sender"],
    },
    "overview.asked.failed.title": {
      text: "Je n’ai pas pu vous désabonner de {sender}",
      params: ["sender"],
    },
    "overview.asked.failed.detail": {
      text: "{count, plural, one {# e-mail archivé.} other {# e-mails archivés.}} J’archiverai aussi les nouveaux.",
      params: ["count"],
    },
    "overview.asked.archived.title": {
      text: "{sender} sera désormais archivé",
      params: ["sender"],
    },
    "overview.asked.detail": {
      text: "{count, plural, one {# e-mail archivé.} other {# e-mails archivés.}}",
      params: ["count"],
    },
    "overview.asked.kept": {
      text: "{sender} est conservé.",
      params: ["sender"],
    },
    "overview.asked.undo": {
      text: "Annuler l’archivage",
      params: [],
    },
    "overview.stillWrites.title": {
      text: "{sender} écrit encore",
      params: ["sender"],
    },
    "overview.stillWrites.detail": {
      text: "J’archive ses nouveaux e-mails.",
      params: [],
    },
    "overview.stillWrites.stop": {
      text: "Ne plus archiver…",
      params: [],
    },
  },
  ja: {
    "overview.ask.unsubscribe.title": {
      text: "{sender} の配信を停止しますか？",
      params: ["sender"],
    },
    "overview.ask.unsubscribe.detail": {
      text: "{count, plural, other {#件}}のメールは一度も開かれていません。停止に失敗したり、引き続き届いたりする場合は、新しいメールをアーカイブします。配信停止は元に戻せません。",
      params: ["count"],
    },
    "overview.ask.unsubscribe.action": {
      text: "配信停止して{count, number}件をアーカイブ",
      params: ["count"],
    },
    "overview.ask.archive.title": {
      text: "今後 {sender} をアーカイブしますか？",
      params: ["sender"],
    },
    "overview.ask.archive.detail": {
      text: "{count, plural, other {#件}}のメールは一度も開かれておらず、配信停止の方法もありません。",
      params: ["count"],
    },
    "overview.ask.archive.action": {
      text: "{count, number}件と今後の分をアーカイブ",
      params: ["count"],
    },
    "overview.ask.keep": {
      text: "残す",
      params: [],
    },
    "overview.ask.offline": {
      text: "オフラインのため、何も変更していません。",
      params: [],
    },
    "overview.ask.error": {
      text: "うまくいきませんでした。変更内容は「アクティビティ」で確認できます。",
      params: [],
    },
    "overview.asked.unsubscribed.title": {
      text: "{sender} の配信を停止しました",
      params: ["sender"],
    },
    "overview.asked.failed.title": {
      text: "{sender} の配信を停止できませんでした",
      params: ["sender"],
    },
    "overview.asked.failed.detail": {
      text: "{count, plural, other {#件}}のメールをアーカイブしました。今後の分もアーカイブします。",
      params: ["count"],
    },
    "overview.asked.archived.title": {
      text: "今後 {sender} はアーカイブします",
      params: ["sender"],
    },
    "overview.asked.detail": {
      text: "{count, plural, other {#件}}のメールをアーカイブしました。",
      params: ["count"],
    },
    "overview.asked.kept": {
      text: "{sender} を残しました。",
      params: ["sender"],
    },
    "overview.asked.undo": {
      text: "アーカイブを取り消す",
      params: [],
    },
    "overview.stillWrites.title": {
      text: "{sender} から引き続き届いています",
      params: ["sender"],
    },
    "overview.stillWrites.detail": {
      text: "新しいメールはアーカイブしています。",
      params: [],
    },
    "overview.stillWrites.stop": {
      text: "アーカイブを停止…",
      params: [],
    },
  },
} as const;
