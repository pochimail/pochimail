export const storageMessages = {
  en: {
    "storage.damaged.title": { text: "I can’t read my database", params: [] },
    "storage.damaged.description": {
      text: "The database on this {device} may be damaged. Erase everything to start again. Your email stays.",
      params: ["device"],
    },
    "erase.unreadable.body": {
      text: "Pochimail deletes your accounts, history, rules, settings and AI models from this {device}, then restarts. Your email and saved files stay. I can’t sign you out first: to remove Pochimail’s access, open myaccount.google.com/linkedapps.",
      params: ["device"],
    },
    "storage.blocked.title": { text: "Pochimail can’t open its data right now", params: [] },
    "storage.blocked.description": {
      text: "Restart Pochimail to try again. Your emails are safe with your provider.",
      params: [],
    },
    "storage.blocked.details": {
      text: "I couldn’t open your data. Nothing was changed, so your data is still there.",
      params: [],
    },
  },
  fr: {
    "storage.damaged.title": { text: "Je ne peux pas lire ma base de données", params: [] },
    "storage.damaged.description": {
      text: "La base de données sur cet {device} est peut-être endommagée. Effacez tout pour recommencer. Vos e-mails sont conservés.",
      params: ["device"],
    },
    "erase.unreadable.body": {
      text: "Pochimail supprime de cet {device} vos comptes, l’historique, les règles, les réglages et les modèles d’IA, puis redémarre. Vos e-mails et les fichiers enregistrés sont conservés. Je ne peux pas vous déconnecter avant : pour retirer l’accès de Pochimail, ouvrez myaccount.google.com/linkedapps.",
      params: ["device"],
    },
    "storage.blocked.title": {
      text: "Pochimail ne peut pas ouvrir ses données pour le moment",
      params: [],
    },
    "storage.blocked.description": {
      text: "Redémarrez Pochimail pour réessayer. Vos e-mails restent en sécurité chez votre fournisseur.",
      params: [],
    },
    "storage.blocked.details": {
      text: "Je n’ai pas pu ouvrir vos données. Rien n’a été modifié : vos données sont toujours là.",
      params: [],
    },
  },
  ja: {
    "storage.damaged.title": { text: "データベースを読み込めません", params: [] },
    "storage.damaged.description": {
      text: "この{device}のデータベースが破損している可能性があります。すべて消去すると最初からやり直せます。メールはそのまま残ります。",
      params: ["device"],
    },
    "erase.unreadable.body": {
      text: "この{device}からアカウント、履歴、ルール、設定、AIモデルを削除して再起動します。メールと保存したファイルはそのまま残ります。先にサインアウトできないため、Pochimailのアクセスを取り消すには myaccount.google.com/linkedapps を開いてください。",
      params: ["device"],
    },
    "storage.blocked.title": { text: "Pochimailがデータを開けません", params: [] },
    "storage.blocked.description": {
      text: "Pochimailを再起動して、もう一度お試しください。メールはプロバイダーに安全に保管されています。",
      params: [],
    },
    "storage.blocked.details": {
      text: "データを開けませんでした。何も変更していないので、データは残っています。",
      params: [],
    },
  },
} as const;
