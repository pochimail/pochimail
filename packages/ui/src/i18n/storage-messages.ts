export const storageMessages = {
  en: {
    "storage.passphrase.title": { text: "Lock your local data", params: [] },
    "storage.passphrase.description": {
      text: "No password manager is available here. A passphrase protects your local data.",
      params: [],
    },
    "storage.passphrase.label": { text: "Passphrase", params: [] },
    "storage.passphrase.repeat": { text: "Repeat the passphrase", params: [] },
    "storage.passphrase.mismatch": { text: "The two passphrases don’t match.", params: [] },
    "storage.passphrase.tooShort": {
      text: "Use at least {count, number} characters. A short sentence works well.",
      params: ["count"],
    },
    "storage.passphrase.protects.title": { text: "What a passphrase protects", params: [] },
    "storage.passphrase.protects.body": {
      text: "You enter it each time you open Pochimail. It can’t be recovered if you lose it.",
      params: [],
    },
    "storage.passphrase.submit": { text: "Use this passphrase", params: [] },
    "storage.passphrase.pending": { text: "Locking your data…", params: [] },
    "storage.unprotected.choose": { text: "Store without protection", params: [] },
    "storage.unprotected.title": { text: "Store without protection?", params: [] },
    "storage.unprotected.description": {
      text: "Your data on this computer stays unlocked.",
      params: [],
    },
    "storage.unprotected.open.title": { text: "What stays open", params: [] },
    "storage.unprotected.open.body": {
      text: "Anyone who can read your files can read senders, dates and how your email is organized.",
      params: [],
    },
    "storage.unprotected.safe.title": { text: "What is not affected", params: [] },
    "storage.unprotected.safe.body": {
      text: "Your email stays with your provider. Saved files stay where they are.",
      params: [],
    },
    "storage.unprotected.usePassphrase": { text: "Use a passphrase", params: [] },
    "storage.unlock.title": { text: "Enter your passphrase", params: [] },
    "storage.unlock.description": { text: "Your local data is locked.", params: [] },
    "storage.unlock.hint": { text: "I can’t recover a lost passphrase.", params: [] },
    "storage.unlock.submit": { text: "Unlock", params: [] },
    "storage.unlock.pending": { text: "Unlocking…", params: [] },
    "storage.unlock.wrong": { text: "That isn’t the right passphrase.", params: [] },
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
      text: "If your {device} asks for a password, allow it. Your emails are safe with your provider.",
      params: ["device"],
    },
    "storage.blocked.details": {
      text: "I couldn’t get the key to your data. The password request was refused, your password store is unavailable, or the saved key is damaged. No new key was created, so your data is still there.",
      params: [],
    },
    "storage.failed": {
      text: "I couldn’t save your choice. Nothing was changed. Restart Pochimail and try again.",
      params: [],
    },
  },
  fr: {
    "storage.passphrase.title": { text: "Protégez vos données locales", params: [] },
    "storage.passphrase.description": {
      text: "Aucun gestionnaire de mots de passe n’est disponible ici. Une phrase secrète protège vos données locales.",
      params: [],
    },
    "storage.passphrase.label": { text: "Phrase secrète", params: [] },
    "storage.passphrase.repeat": { text: "Répétez la phrase secrète", params: [] },
    "storage.passphrase.mismatch": {
      text: "Les deux phrases secrètes ne correspondent pas.",
      params: [],
    },
    "storage.passphrase.tooShort": {
      text: "Utilisez au moins {count, number} caractères. Une courte phrase convient très bien.",
      params: ["count"],
    },
    "storage.passphrase.protects.title": { text: "Ce que protège la phrase secrète", params: [] },
    "storage.passphrase.protects.body": {
      text: "Vous la saisissez à chaque ouverture de Pochimail. Si vous la perdez, elle est irrécupérable.",
      params: [],
    },
    "storage.passphrase.submit": { text: "Utiliser cette phrase secrète", params: [] },
    "storage.passphrase.pending": { text: "Verrouillage en cours…", params: [] },
    "storage.unprotected.choose": { text: "Enregistrer sans protection", params: [] },
    "storage.unprotected.title": { text: "Enregistrer sans protection ?", params: [] },
    "storage.unprotected.description": {
      text: "Vos données sur cet ordinateur ne seront pas verrouillées.",
      params: [],
    },
    "storage.unprotected.open.title": { text: "Ce qui reste lisible", params: [] },
    "storage.unprotected.open.body": {
      text: "Toute personne ayant accès à vos fichiers peut lire les expéditeurs, les dates et le classement de vos e-mails.",
      params: [],
    },
    "storage.unprotected.safe.title": { text: "Ce qui ne change pas", params: [] },
    "storage.unprotected.safe.body": {
      text: "Vos e-mails restent chez votre fournisseur. Les fichiers enregistrés restent à leur place.",
      params: [],
    },
    "storage.unprotected.usePassphrase": { text: "Utiliser une phrase secrète", params: [] },
    "storage.unlock.title": { text: "Saisissez votre phrase secrète", params: [] },
    "storage.unlock.description": { text: "Vos données locales sont verrouillées.", params: [] },
    "storage.unlock.hint": {
      text: "Je ne peux pas récupérer une phrase secrète perdue.",
      params: [],
    },
    "storage.unlock.submit": { text: "Déverrouiller", params: [] },
    "storage.unlock.pending": { text: "Déverrouillage en cours…", params: [] },
    "storage.unlock.wrong": { text: "Ce n’est pas la bonne phrase secrète.", params: [] },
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
      text: "Si votre {device} demande un mot de passe, autorisez l’accès. Vos e-mails restent en sécurité chez votre fournisseur.",
      params: ["device"],
    },
    "storage.blocked.details": {
      text: "Je n’ai pas pu obtenir la clé de vos données. La demande de mot de passe a été refusée, le trousseau est indisponible ou la clé enregistrée est endommagée. Aucune nouvelle clé n’a été créée : vos données sont toujours là.",
      params: [],
    },
    "storage.failed": {
      text: "Je n’ai pas pu enregistrer votre choix. Rien n’a été modifié. Redémarrez Pochimail et réessayez.",
      params: [],
    },
  },
  ja: {
    "storage.passphrase.title": { text: "ローカルデータをロック", params: [] },
    "storage.passphrase.description": {
      text: "ここではパスワード管理機能を利用できません。パスフレーズでローカルデータを保護します。",
      params: [],
    },
    "storage.passphrase.label": { text: "パスフレーズ", params: [] },
    "storage.passphrase.repeat": { text: "パスフレーズをもう一度入力", params: [] },
    "storage.passphrase.mismatch": { text: "2つのパスフレーズが一致しません。", params: [] },
    "storage.passphrase.tooShort": {
      text: "{count, number}文字以上にしてください。短い文章でも大丈夫です。",
      params: ["count"],
    },
    "storage.passphrase.protects.title": { text: "パスフレーズで保護されるもの", params: [] },
    "storage.passphrase.protects.body": {
      text: "Pochimailを開くたびに入力します。紛失すると復元できません。",
      params: [],
    },
    "storage.passphrase.submit": { text: "このパスフレーズを使う", params: [] },
    "storage.passphrase.pending": { text: "データをロックしています…", params: [] },
    "storage.unprotected.choose": { text: "保護せずに保存", params: [] },
    "storage.unprotected.title": { text: "保護せずに保存しますか？", params: [] },
    "storage.unprotected.description": {
      text: "このパソコンのデータはロックされません。",
      params: [],
    },
    "storage.unprotected.open.title": { text: "読める状態になるもの", params: [] },
    "storage.unprotected.open.body": {
      text: "ファイルにアクセスできる人は、送信元、日付、メールの分類を読めます。",
      params: [],
    },
    "storage.unprotected.safe.title": { text: "影響を受けないもの", params: [] },
    "storage.unprotected.safe.body": {
      text: "メールはプロバイダーに残ります。保存したファイルはそのままです。",
      params: [],
    },
    "storage.unprotected.usePassphrase": { text: "パスフレーズを使う", params: [] },
    "storage.unlock.title": { text: "パスフレーズを入力", params: [] },
    "storage.unlock.description": { text: "ローカルデータはロックされています。", params: [] },
    "storage.unlock.hint": { text: "紛失したパスフレーズは復元できません。", params: [] },
    "storage.unlock.submit": { text: "ロック解除", params: [] },
    "storage.unlock.pending": { text: "ロック解除中…", params: [] },
    "storage.unlock.wrong": { text: "パスフレーズが正しくありません。", params: [] },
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
      text: "{device}でパスワードを求められたら、許可してください。メールはプロバイダーに安全に保管されています。",
      params: ["device"],
    },
    "storage.blocked.details": {
      text: "データの鍵を取得できませんでした。パスワードの要求が拒否されたか、パスワードの保管先が利用できないか、保存した鍵が壊れています。新しい鍵は作成していないので、データは残っています。",
      params: [],
    },
    "storage.failed": {
      text: "選択を保存できませんでした。何も変更されていません。Pochimailを再起動して、もう一度お試しください。",
      params: [],
    },
  },
} as const;
