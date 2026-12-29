import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import { z } from "zod";

/** What an email proves about an account with its sender. Only this word is stored, never the subject. */
export const accountEventKindSchema = z.enum([
  "account-created",
  "verify-address",
  "password-reset",
  "new-sign-in",
  "order",
  "plan-started",
  "account-closed",
]);
export type AccountEventKind = z.infer<typeof accountEventKindSchema>;

const MAX_SUBJECT_CHARS = 300;

// Replies and forwards come from people; offers, advice and mailing lists are not about an account.
const NEVER =
  /^(re|fwd?|tr)\s*:|[%]|\b(off|save|sale|win|tips?|guide|quiz|newsletter|webinar|event)\b|soldes|conseils?|atelier|événement|メルマガ|メールマガジン|ウェビナー|イベント|キャンペーン|クーポン|ポイント|セール/u;

// Read in this order: the first kind that matches wins, so a plan is not read as an account.
const RULES: readonly (readonly [AccountEventKind, readonly RegExp[]])[] = [
  [
    "account-closed",
    [
      /\byour account (has been|was|is now) (closed|deleted)\b/,
      /\baccount (deletion|closure) confirm|\bconfirmation of account (deletion|closure)\b/,
      /\bwe(['’]ve| have) (closed|deleted) your account\b/,
      /\bvotre compte (a été|est désormais|est maintenant) (supprimé|clôturé|fermé)/,
      /\b(suppression|clôture) de votre compte confirmée|\bconfirmation de la (suppression|clôture) de votre compte\b/,
      /退会(手続き)?(が)?完了|アカウント(が|の)?削除(されました|が完了|完了)/,
    ],
  ],
  [
    "password-reset",
    [
      /\breset (your )?password\b|\bpassword reset\b|\bforgot your password\b/,
      /\byour password (has been|was) (changed|reset)\b/,
      /\bréinitialis(ation|ez|er) (de )?votre mot de passe\b/,
      /\bvotre mot de passe a été (modifié|réinitialisé)|\bdemande de nouveau mot de passe\b/,
      /パスワード(の)?(再設定|リセット|再発行)|パスワードをリセット|パスワードが変更されました/,
    ],
  ],
  [
    "new-sign-in",
    [
      /\bnew (sign[- ]?in|log[- ]?in)( (to|from|on|for|detected|alert)\b|\s*([:!.]|$))/,
      /\byour account was signed in\b|\bnew device signed in to your\b/,
      /\bnouvelle connexion (à votre compte|détectée)\b|\bconnexion depuis un nouvel appareil\b/,
      /新しい((端末|デバイス)からの?)?(ログイン|サインイン)(が|を)(ありました|検知)|ログイン通知|不審なログインを検知/,
    ],
  ],
  [
    "verify-address",
    [
      /\b(verify|confirm) your (e-?mail)\b|\bverification code\b|\bactivate your account\b/,
      /\b(vérifiez|confirmez|veuillez confirmer|activez) votre (adresse|compte)\b|\bcode de vérification\b/,
      /(メール|email)(アドレス)?(の)?(確認|認証)(を)?(お願い|してください|のお願い)|認証コード|本登録を(完了して|お願い)/,
    ],
  ],
  [
    "plan-started",
    [
      /\bsubscription (has started|confirmation|confirmed)\b|\byou['’]re now subscribed to\b/,
      /\b(trial has started|trial starts today)\b|\bwelcome to your .*\bplan\b/,
      /\bvotre (abonnement|essai gratuit) (a commencé|est activé)|\bconfirmation de votre abonnement\b/,
      /\bbienvenue dans votre offre\b/,
      /ご契約ありがとう|(無料体験|無料トライアル)(が|を)開始|プラン.*(登録|申し込み)が完了|定期購入の開始/,
    ],
  ],
  [
    "order",
    [
      /\border (has been )?(confirmation|confirmed)\b|\bthank(s| you) for your order\b/,
      /\byour order has (been )?shipped\b|\bwe(['’]ve| have) received your order\b|\breceipt for order\b/,
      /\bconfirmation de (votre )?commande\b|\bvotre commande (a été (expédiée|confirmée)|est confirmée)/,
      /\bmerci pour votre commande\b|\bnous avons bien reçu votre commande\b/,
      /ご注文(ありがとう|の確認|内容の確認|を承り|を受け付け|商品を発送)/,
    ],
  ],
  [
    "account-created",
    [
      /\baccount (has been|was) (successfully )?created\b|\byour (new )?account is ready\b/,
      /\bfor creating (an|your) account\b|\bthank(s| you) for (signing up|registering)\b/,
      /\bregistration confirm|\bsuccessfully registered\b/,
      /\bvotre compte (a bien été créé|est prêt)|\bcréation de votre compte\b/,
      /\b(confirmation de|merci pour) votre inscription\b/,
      /(アカウント|会員|新規)(登録|作成)(ありがとう|が完了|完了)|アカウントが作成されました/,
    ],
  ],
];

/**
 * Broad words a mail server can search subjects for, so old mail is re-read only where a rule
 * might match. Every rule's subject holds at least one of them.
 */
export const ACCOUNT_SEARCH_TERMS: readonly string[] = [
  ...["account", "password", "sign-in", "signed in", "login", "verify", "verification"],
  ...["confirm", "email", "order", "subscription", "subscribed", "trial", "plan"],
  ...["registration", "registering", "registered", "signing up"],
  ...["compte", "mot de passe", "connexion", "commande", "abonnement", "essai", "inscription"],
  ...["vérifiez", "confirmez", "vérification", "votre offre"],
  ...["アカウント", "パスワード", "ログイン", "サインイン", "認証", "確認", "登録"],
  ...["注文", "契約", "無料", "定期購入", "退会"],
];

const automated = (from: string): boolean => {
  const at = from.lastIndexOf("@");
  return (
    !FREE_MAIL_HOSTS.has(from.slice(at + 1).toLowerCase()) &&
    !/(^|[._+-])(news|newsletters?|marketing|promos?|promotions|deals|offers|digest)([._+-]|$)/i.test(
      from.slice(0, at),
    )
  );
};

/** Precision first: mail from a person, a mailing list or an offer proves nothing. */
export function accountEventOf(mail: {
  readonly from: string;
  readonly subject: string;
  readonly hasListUnsubscribe: boolean;
}): AccountEventKind | undefined {
  if (mail.hasListUnsubscribe || !automated(mail.from)) return undefined;
  const subject = mail.subject.slice(0, MAX_SUBJECT_CHARS).normalize("NFKC").toLowerCase().trim();
  if (NEVER.test(subject)) return undefined;
  return RULES.find(([, patterns]) => patterns.some((pattern) => pattern.test(subject)))?.[0];
}
