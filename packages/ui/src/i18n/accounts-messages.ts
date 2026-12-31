export const accountsMessages = {
  en: {
    "settings.accounts": { text: "Accounts", params: [] },
    "accounts.provider.google": { text: "Gmail", params: [] },
    "accounts.provider.microsoft": { text: "Outlook", params: [] },
    "accounts.outlook.canChange": { text: "Outlook · can change", params: [] },
    "accounts.needsReauth": { text: "Signed out", params: [] },
    "accounts.reconnect": { text: "Reconnect", params: [] },
    "accounts.flagsUnread": {
      text: "Starred and flagged mail couldn’t be checked. Older mail is kept.",
      params: [],
    },
    "accounts.remove": { text: "Remove…", params: [] },
    "accounts.remove.title": { text: "Remove {address}?", params: ["address"] },
    "accounts.remove.body": {
      text: "Pochimail revokes its access and deletes what it kept for this account on this {device}. Your email and saved files stay.",
      params: ["device"],
    },
    "accounts.remove.body.outlook": {
      text: "Pochimail deletes what it kept for this account on this {device}. Your email and saved files stay. You can remove its access in your Microsoft account.",
      params: ["device"],
    },
    "accounts.remove.confirm": { text: "Remove account", params: [] },
    "accounts.remove.cancel": { text: "Keep account", params: [] },
    "accounts.remove.failed": {
      text: "I couldn’t remove this account. Nothing was changed.",
      params: [],
    },
    "accounts.removed": { text: "Removed {address}.", params: ["address"] },
    "accounts.removed.notRevoked": {
      text: "I removed {address}. {provider} may still list Pochimail among its connected apps: you can remove it there.",
      params: ["address", "provider"],
    },
    "reconnect.failed": {
      text: "I couldn’t reconnect your account. Please try again.",
      params: [],
    },
    "reconnect.wrongAccount": {
      text: "That sign-in was for a different account. Choose the account I lost access to.",
      params: [],
    },
    "accounts.provider.imap": { text: "Email", params: [] },
    "accounts.labelFolders": { text: "Label with folders", params: [] },
    "accounts.labelFolders.hint": { text: "Your other mail apps show them too.", params: [] },
    "accounts.imap.canChange": { text: "Email · can archive and delete", params: [] },
    "accounts.remove.body.imap": {
      text: "Pochimail deletes what it kept for this account on this {device}. Your email and saved files stay. To end its access, delete the app password in your email account.",
      params: ["device"],
    },
    "accounts.service.canChange": {
      text: "{service} · can archive and delete",
      params: ["service"],
    },
    "accounts.remove.body.service": {
      text: "Pochimail deletes what it kept for this account on this {device}. Your email and saved files stay. To end its access, delete the app password in your {service} account.",
      params: ["device", "service"],
    },
    "accounts.removed.imap": {
      text: "Removed {address}. You can now delete its app password.",
      params: ["address"],
    },
  },
  fr: {
    "settings.accounts": { text: "Comptes", params: [] },
    "accounts.provider.google": { text: "Gmail", params: [] },
    "accounts.provider.microsoft": { text: "Outlook", params: [] },
    "accounts.outlook.canChange": { text: "Outlook · peut modifier", params: [] },
    "accounts.needsReauth": { text: "Déconnecté", params: [] },
    "accounts.reconnect": { text: "Se reconnecter", params: [] },
    "accounts.flagsUnread": {
      text: "Messages suivis non vérifiés. Les anciens e-mails sont conservés.",
      params: [],
    },
    "accounts.remove": { text: "Retirer…", params: [] },
    "accounts.remove.title": { text: "Retirer {address} ?", params: ["address"] },
    "accounts.remove.body": {
      text: "Pochimail révoque son accès et supprime ce qu’il a enregistré pour ce compte sur cet {device}. Vos e-mails et les fichiers enregistrés sont conservés.",
      params: ["device"],
    },
    "accounts.remove.body.outlook": {
      text: "Pochimail supprime ce qu’il a enregistré pour ce compte sur cet {device}. Vos e-mails et les fichiers enregistrés sont conservés. Vous pouvez retirer son accès dans votre compte Microsoft.",
      params: ["device"],
    },
    "accounts.remove.confirm": { text: "Retirer le compte", params: [] },
    "accounts.remove.cancel": { text: "Conserver le compte", params: [] },
    "accounts.remove.failed": {
      text: "Je n’ai pas pu retirer ce compte. Rien n’a été modifié.",
      params: [],
    },
    "accounts.removed": { text: "{address} a été retiré.", params: ["address"] },
    "accounts.removed.notRevoked": {
      text: "J’ai retiré {address}. {provider} affiche peut-être encore Pochimail parmi les applications connectées : vous pouvez l’y retirer.",
      params: ["address", "provider"],
    },
    "reconnect.failed": {
      text: "Je n’ai pas pu reconnecter votre compte. Veuillez réessayer.",
      params: [],
    },
    "reconnect.wrongAccount": {
      text: "Vous vous êtes connecté avec un autre compte. Choisissez celui auquel je n’ai plus accès.",
      params: [],
    },
    "accounts.provider.imap": { text: "E-mail", params: [] },
    "accounts.labelFolders": { text: "Des dossiers comme libellés", params: [] },
    "accounts.labelFolders.hint": {
      text: "Vos autres applications de messagerie les affichent aussi.",
      params: [],
    },
    "accounts.imap.canChange": {
      text: "E-mail · peut archiver et supprimer",
      params: [],
    },
    "accounts.remove.body.imap": {
      text: "Pochimail supprime de cet {device} ce qu’il a gardé pour ce compte. Vos e-mails et les fichiers enregistrés sont conservés. Pour couper son accès, supprimez le mot de passe d’application dans votre compte de messagerie.",
      params: ["device"],
    },
    "accounts.service.canChange": {
      text: "{service} · peut archiver et supprimer",
      params: ["service"],
    },
    "accounts.remove.body.service": {
      text: "Pochimail supprime ce qu’il a gardé pour ce compte sur ce {device}. Vos e-mails et vos fichiers enregistrés restent. Pour couper son accès, supprimez le mot de passe d’application dans votre compte {service}.",
      params: ["device", "service"],
    },
    "accounts.removed.imap": {
      text: "{address} a été retiré. Vous pouvez maintenant supprimer son mot de passe d’application.",
      params: ["address"],
    },
  },
  ja: {
    "settings.accounts": { text: "アカウント", params: [] },
    "accounts.provider.google": { text: "Gmail", params: [] },
    "accounts.provider.microsoft": { text: "Outlook", params: [] },
    "accounts.outlook.canChange": { text: "Outlook・変更可", params: [] },
    "accounts.needsReauth": { text: "ログアウト中", params: [] },
    "accounts.reconnect": { text: "再接続", params: [] },
    "accounts.flagsUnread": {
      text: "スターやフラグを確認できません。以前のメールは保護されます。",
      params: [],
    },
    "accounts.remove": { text: "削除…", params: [] },
    "accounts.remove.title": { text: "{address}を削除しますか？", params: ["address"] },
    "accounts.remove.body": {
      text: "Pochimailはアクセス権を取り消し、このアカウントについてこの{device}に保存したデータを削除します。メールと保存したファイルは残ります。",
      params: ["device"],
    },
    "accounts.remove.body.outlook": {
      text: "このアカウントについてこの{device}に保存したデータを削除します。メールと保存したファイルは残ります。Pochimailのアクセス権は、Microsoftアカウントで削除できます。",
      params: ["device"],
    },
    "accounts.remove.confirm": { text: "アカウントを削除", params: [] },
    "accounts.remove.cancel": { text: "アカウントを残す", params: [] },
    "accounts.remove.failed": {
      text: "このアカウントを削除できませんでした。何も変更されていません。",
      params: [],
    },
    "accounts.removed": { text: "{address}を削除しました。", params: ["address"] },
    "accounts.removed.notRevoked": {
      text: "{address}を削除しました。{provider}の連携アプリ一覧にPochimailが残っている場合は、そこから削除できます。",
      params: ["address", "provider"],
    },
    "reconnect.failed": {
      text: "アカウントを再接続できませんでした。もう一度お試しください。",
      params: [],
    },
    "reconnect.wrongAccount": {
      text: "別のアカウントでログインされました。アクセスできなくなったアカウントを選んでください。",
      params: [],
    },
    "accounts.provider.imap": { text: "メール", params: [] },
    "accounts.labelFolders": { text: "フォルダでラベル付け", params: [] },
    "accounts.labelFolders.hint": { text: "ほかのメールアプリにも表示されます。", params: [] },
    "accounts.imap.canChange": { text: "メール・アーカイブと削除が可能", params: [] },
    "accounts.remove.body.imap": {
      text: "この{device}に保存したこのアカウントのデータを削除します。メールと保存したファイルは残ります。アクセスを止めるには、メールアカウントでアプリ用パスワードを削除してください。",
      params: ["device"],
    },
    "accounts.service.canChange": {
      text: "{service}・アーカイブと削除が可能",
      params: ["service"],
    },
    "accounts.remove.body.service": {
      text: "この{device}に保存したこのアカウントのデータを削除します。メールと保存したファイルは残ります。アクセスを終了するには、{service}のアカウントでアプリ用パスワードを削除してください。",
      params: ["device", "service"],
    },
    "accounts.removed.imap": {
      text: "{address}を削除しました。アプリ用パスワードも削除できます。",
      params: ["address"],
    },
  },
} as const;
