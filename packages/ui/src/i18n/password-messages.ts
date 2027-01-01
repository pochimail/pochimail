export const passwordMessages = {
  en: {
    "connect.password.address": { text: "Email address", params: [] },
    "connect.password.password": { text: "Password", params: [] },
    "connect.password.password.hint": {
      text: "Use an app password if your provider offers one.",
      params: [],
    },
    "connect.password.appPassword": { text: "App password", params: [] },
    "connect.password.steps.paste": { text: "Create one and paste it below.", params: [] },
    "connect.password.useProvider": {
      text: "For {provider} addresses, go back and choose {provider}.",
      params: ["provider"],
    },
    "connect.password.noProvider": {
      text: "I can’t connect {provider} addresses yet.",
      params: ["provider"],
    },
    "connect.password.openPage": { text: "Open {site}", params: ["site"] },
    "connect.password.openFailed": { text: "I couldn’t open your browser.", params: [] },
    "connect.password.offline": {
      text: "I couldn’t connect securely to the server. Check your connection and try again.",
      params: [],
    },
    "connect.password.server": { text: "{provider} server", params: ["provider"] },
    "connect.password.port": { text: "Port", params: [] },
    "connect.password.submit": { text: "Connect", params: [] },
    "connect.password.connecting": { text: "Connecting…", params: [] },
    "connect.password.back": { text: "Back", params: [] },
    "connect.password.wrongPassword": {
      text: "The server didn’t accept this address and password.",
      params: [],
    },
    "connect.password.wrongPassword.app": {
      text: "The server didn’t accept this. Use an app password, not your usual password.",
      params: [],
    },
    "connect.password.unreachable": {
      text: "I couldn’t connect securely to the server. Check the server and port.",
      params: [],
    },
  },
  fr: {
    "connect.password.address": { text: "Adresse e-mail", params: [] },
    "connect.password.password": { text: "Mot de passe", params: [] },
    "connect.password.password.hint": {
      text: "Utilisez un mot de passe d’application si votre messagerie en propose.",
      params: [],
    },
    "connect.password.appPassword": { text: "Mot de passe d’application", params: [] },
    "connect.password.steps.paste": { text: "Créez-en un et collez-le ci-dessous.", params: [] },
    "connect.password.useProvider": {
      text: "Pour les adresses {provider}, revenez en arrière et choisissez {provider}.",
      params: ["provider"],
    },
    "connect.password.noProvider": {
      text: "Je ne peux pas encore connecter les adresses {provider}.",
      params: ["provider"],
    },
    "connect.password.openPage": { text: "Ouvrir {site}", params: ["site"] },
    "connect.password.openFailed": { text: "Je n’ai pas pu ouvrir votre navigateur.", params: [] },
    "connect.password.offline": {
      text: "Je n’ai pas pu établir de connexion sécurisée avec le serveur. Vérifiez votre connexion, puis réessayez.",
      params: [],
    },
    "connect.password.server": { text: "Serveur {provider}", params: ["provider"] },
    "connect.password.port": { text: "Port", params: [] },
    "connect.password.submit": { text: "Se connecter", params: [] },
    "connect.password.connecting": { text: "Connexion…", params: [] },
    "connect.password.back": { text: "Retour", params: [] },
    "connect.password.wrongPassword": {
      text: "Le serveur n’a pas accepté cette adresse et ce mot de passe.",
      params: [],
    },
    "connect.password.wrongPassword.app": {
      text: "Le serveur a refusé. Utilisez un mot de passe d’application, pas votre mot de passe habituel.",
      params: [],
    },
    "connect.password.unreachable": {
      text: "Je n’ai pas pu établir de connexion sécurisée avec le serveur. Vérifiez le serveur et le port.",
      params: [],
    },
  },
  ja: {
    "connect.password.address": { text: "メールアドレス", params: [] },
    "connect.password.password": { text: "パスワード", params: [] },
    "connect.password.password.hint": {
      text: "アプリ用パスワードがある場合は、それを使ってください。",
      params: [],
    },
    "connect.password.appPassword": { text: "アプリ用パスワード", params: [] },
    "connect.password.steps.paste": {
      text: "パスワードを作成して、下に貼り付けます。",
      params: [],
    },
    "connect.password.useProvider": {
      text: "{provider}のアドレスは、戻って「{provider}」を選んでください。",
      params: ["provider"],
    },
    "connect.password.noProvider": {
      text: "{provider}のアドレスには、まだ対応していません。",
      params: ["provider"],
    },
    "connect.password.openPage": { text: "{site}を開く", params: ["site"] },
    "connect.password.openFailed": { text: "ブラウザを開けませんでした。", params: [] },
    "connect.password.offline": {
      text: "サーバーに安全に接続できませんでした。接続を確認して、もう一度お試しください。",
      params: [],
    },
    "connect.password.server": { text: "{provider}サーバー", params: ["provider"] },
    "connect.password.port": { text: "ポート", params: [] },
    "connect.password.submit": { text: "接続", params: [] },
    "connect.password.connecting": { text: "接続中…", params: [] },
    "connect.password.back": { text: "戻る", params: [] },
    "connect.password.wrongPassword": {
      text: "サーバーがこのアドレスとパスワードを受け付けませんでした。",
      params: [],
    },
    "connect.password.wrongPassword.app": {
      text: "サーバーが受け付けませんでした。通常のパスワードではなく、アプリ用パスワードを使ってください。",
      params: [],
    },
    "connect.password.unreachable": {
      text: "サーバーに安全に接続できませんでした。サーバーとポートを確認してください。",
      params: [],
    },
  },
} as const;
