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
const OFFER =
  /^(re|fwd?|tr)\s*:|[%]|\b(off|save|sale|win|tips?|guide|quiz|newsletter|webinar|event|rewards?|gift|discount|promo|preferences|reviews?)\b|soldes|conseils?|atelier|événement|cadeau|メルマガ|メールマガジン|ウェビナー|イベント|キャンペーン|クーポン|ポイント|セール|特典/u;

// What has not happened, failed or is only advice proves nothing either.
const NOT_DONE = [
  /\b(will|would|could|may|might|cannot|can['’]t|unable|failed|declined|cancell?ed|unless|before|why|habits|fake|introducing|coming soon|next|overdue|keep your|now (required|available))\b/,
  /\bnot (been|yet|be)\b|\b(expiring|expired)\b|\bexpires? (soon|tomorrow|in \d+ days?)\b|\bhow to (spot|delete|protect)\b/,
  /(?<!\p{L})(échoué|annulée?|expiré|expire (bientôt|demain|dans)|peut-être|avant|dès|éviter|erreurs|avis|profitez|découvrez|créez|rejoignez)(?!\p{L})/u,
  /^comment |régulièrement|plus souvent/,
  /できない|できません|遅れる|停止される|方法|画面|機能|受付開始|こちら|すすめ|おすすめ|方へ|まだ|教えないで|ご注意|お考え|ご提案/,
];

/** A rule holds when every one of its patterns is found, in any order. */
type Rule = readonly RegExp[];

const ACCOUNT = /\b(account|profile)\b|(?<!\p{L})compte(?!\p{L})|アカウント/u;
const PASSWORD = /\bpassword\b|mot de passe|パスワード/;
const SIGN_IN =
  /\b(sign(ed)?[- ]?in|log(ged)?[- ]?in(to)?)\b|(?<!\p{L})(connexion|connecté)(?!\p{L})|ログイン|サインイン/u;
const ORDER =
  /\b(order|purchase|package|parcel|booking)\b|(?<!\p{L})(commande|colis|achat|réservation)(?!\p{L})|注文|商品/u;
const PAYMENT = /\bpayment\b|paiement|支払|決済/;
const PLAN =
  /\b(subscription|membership|trial|plan|premium|plus|pro)\b|(?<!\p{L})(abonnement|essai)(?!\p{L})|プラン|プレミアム|有料会員|サブスク|定期購入|無料(体験|トライアル)/u;

// Read in this order: the first kind with a rule that holds wins, so a plan is not read as an account.
const RULES: readonly (readonly [AccountEventKind, readonly Rule[]])[] = [
  [
    "account-closed",
    [
      [
        ACCOUNT,
        /\b(has been|have|was|is( now)?) ([a-z]+ly )?(closed|deleted|deactivated|removed)\b|\b(closed|deleted) your\b/,
      ],
      [
        ACCOUNT,
        /\b(deletion|closure) (is )?(confirm|complete)|\bconfirmation of account (deletion|closure)\b/,
      ],
      [/^account (closed|deleted)$/],
      [
        /votre compte( [\p{L}\d'-]+)? (a (bien )?été|est)( désormais| maintenant)? (supprimé|clôturé|fermé|désactivé)/u,
      ],
      [
        ACCOUNT,
        /^(suppression|clôture) de|(suppression|clôture|fermeture) de votre compte confirmée|confirmation de (la )?(suppression|clôture|fermeture)/,
      ],
      [
        /退会.*(完了|しました|受け付けました)|(アカウント|会員).*(削除|解除)(しました|されました|が完了|完了|のお知らせ)/,
      ],
    ],
  ],
  [
    "password-reset",
    [
      [
        PASSWORD,
        /\b(reset|changed|updated|forgot(ten)?|assistance|recovery|remember)\b|\b(set|choose|create) a new\b/,
      ],
      [/^recover your account\b/],
      [
        PASSWORD,
        /réinitialis|(a (bien )?été|bien) (modifié|changé|mis à jour)|changement de|oublié|nouveau mot de passe|^(modification|changement|changez) /,
      ],
      [/réinitialisation/, /demande/],
      [
        PASSWORD,
        /再設定|リセット|再発行|(変更|更新)(手続き)?(の|が)?(お知らせ|完了|されました|しました)/,
      ],
    ],
  ],
  [
    "new-sign-in",
    [
      [SIGN_IN, /\bnew (sign[- ]?in|log[- ]?in)( (to|from|on|for|detected|alert)\b|\s*([:!.]|$))/],
      [
        SIGN_IN,
        /\b(new|another|unknown) (device|browser|location)\b|\b(unusual|suspicious)\b|\b(attempt (was )?(blocked|prevented)|just used)\b/,
      ],
      [/\byour account was (signed in|accessed)\b|^did you just (sign|log) ?in\b/],
      [
        SIGN_IN,
        /nouvelle connexion( à votre compte| détectée| sur votre compte| à \S+$|$)|nouvel appareil|inhabituelle|suspecte/,
      ],
      [
        SIGN_IN,
        /(新しい|新規|別の|不審な|不正な?).*(ログイン|サインイン)|(ログイン|サインイン)(がありました|されました|を検知|通知|のお知らせ)/,
      ],
    ],
  ],
  [
    "verify-address",
    [
      [
        /\b(verify|confirm|validate|activate|authenticate) (your |my )?(new )?([\p{L}\d'-]+ )?(e-?mail|account|registration|identity)\b|\bverify your address\b/u,
      ],
      [
        /\b(verify|confirm) (that )?it['’]s (really )?you\b|\bfinish setting up your\b|^e-?mail (verification|confirmation)\b/,
      ],
      [
        /\b(verification|security|confirmation|activation|sign[- ]?in|log[- ]?in) (code|link)\b(?! (of|changes?)\b)|\bone[- ]time (pass ?code|password|code)\b|\b(otp|access code)\b/,
      ],
      [
        /\bcode\b/,
        /\b\d{4,8}\b|(?<!\p{L})votre code(?!\p{L})/u,
        /\b(sign|log|verify|confirm|your)\b|votre/,
      ],
      [
        /(vérifiez|validez|confirmez|activez|confirmer|vérification de) (votre )?([\p{L}\d'-]+ )?(adresse|compte|inscription|e-?mail)/u,
      ],
      [
        /confirmation de votre adresse (e-?mail|électronique)|code (de (vérification|sécurité|connexion|confirmation|validation)|d['’]activation|à usage unique)/,
      ],
      [
        /(メール|email|本人)(アドレス)?(の|を)?(ご)?(確認|認証)|アカウントの(確認|認証)$|(認証|確認)(コード|番号)|ワンタイム|メール認証|仮登録|本登録を(完了して|お願い)/,
      ],
    ],
  ],
  [
    "plan-started",
    [
      [
        PLAN,
        /\b(has (started|begun|been upgraded)|starts (today|now)|is (now )?(active|confirmed)|confirmation|confirmed|you['’]ve started|now subscribed|you['’]re now an?|activated)\b/,
      ],
      [
        /\bwelcome to (your .*\bplan|([\p{L}\d'-]+ )?(premium|plus|pro))\b|\byour free (month|week|trial) starts\b/u,
      ],
      [/\b(thank(s| you) for subscribing|you['’]ve subscribed) to .*\b(pro|premium|plus)\b/],
      [
        PLAN,
        /a commencé|est (désormais )?(actif|activé|confirmé)|confirmation de|merci pour|^abonnement confirmé|bienvenue dans/,
      ],
      [/bienvenue dans votre offre/],
      [PLAN, /開始|始まり|(登録|申し込み)(手続き)?(が|の)?(完了|ありがとう)/],
      [/ご契約ありがとう/],
    ],
  ],
  [
    "order",
    [
      [
        ORDER,
        /\b(confirm(ed|ation)|received|shipped|dispatched|delivered|placed|receipt|invoice|details)\b|on (its|the) way|out for delivery|\bthank(s| you)\b|\bwe got\b/,
      ],
      [PAYMENT, /\b(confirmation|received)\b|thank(s| you)|confirmation de|reçu|完了/],
      [
        /^your ([\p{L}\d'-]+ )?order( (#|n° ?)?[a-z-]*\d[\w-]*)?$|^order #?[a-z-]*\d[\w-]*|^shipp(ed|ing confirmation)\b|\b(receipt (for|from)|your item has shipped|and your receipt)\b/u,
      ],
      [
        ORDER,
        /(a (bien )?été|est) (expédiée?|confirmée?|livrée?|enregistrée?|reçue?)|confirm|merci pour|bien reçu|en route|expédition|en préparation|^votre commande( [\p{L}\d'-]+)?$/u,
      ],
      [/^votre facture\b|reçu de votre/],
      [ORDER, /ありがとう|確認|受付|受け付け|承り|発送|出荷|内容/],
      [/発送(完了)?のお知らせ|ご(購入|予約)ありがとう|お届け予定のお知らせ|領収書/],
    ],
  ],
  [
    "account-created",
    [
      [
        ACCOUNT,
        /\b(account|profile) (has been |was |is )?(now )?(successfully )?(created|ready|active|all set|live|activated)\b/,
      ],
      [
        ACCOUNT,
        /\bsuccessfully created\b|\bactivation successful\b|\ball signed up\b|\bfor creating\b|\byour new ([\p{L}\d'-]+ )?account\b|\bgetting started\b|\bnew login details\b|\b(has been|is) set up\b|\byou['’]re registered\b/u,
      ],
      [
        /\bthank(s| you) for (signing up|registering|joining|creating)\b|\bsuccessfully (registered|signed up)\b/,
      ],
      [/\bregistration\b/, /\b(confirm|successful|complete|done)/],
      [/(?<!\p{L})(compte|espace client)(?!\p{L})/u, /créé|est (prêt|ouvert|activé)|^création de/],
      [/inscription/, /confirm|merci pour|validée|prise en compte|enregistrée/],
      [/merci de vous être inscrit/],
      [
        /アカウント|会員|ユーザー|新規|ご登録|ご入会|^(【[^】]*】)?登録/,
        /ありがとう|完了|作成(されました|しました)|開設/,
      ],
    ],
  ],
];

// "Welcome to spring" greets nobody's account, so the name greeted has to be the sender's.
const WELCOME =
  /^(?:welcome to |bienvenue (?:chez|sur) )([\p{L}\d-]+)(?:, [\p{L}'-]+)? ?[!.]?$|^([\p{L}\d-]+)へようこそ[!。]?$/u;

const welcomesToSender = (subject: string, from: string): boolean => {
  const match = WELCOME.exec(subject);
  const name = match?.[1] ?? match?.[2];
  const host = from.slice(from.lastIndexOf("@") + 1).toLowerCase();
  return name !== undefined && host.split(".").includes(name);
};

/**
 * Broad words a mail server can search subjects for, so old mail is re-read only where a rule
 * might match. Every rule's subject holds at least one of them.
 */
export const ACCOUNT_SEARCH_TERMS: readonly string[] = [
  ...["account", "password", "sign-in", "sign in", "signed in", "login", "log in", "logged"],
  ...["verify", "verification", "confirm", "code", "passcode", "one-time", "email", "identity"],
  ...["otp", "order", "receipt", "purchase", "payment", "booking", "shipping", "package"],
  ...["invoice", "delivery", "shipped", "e-ticket", "subscription", "subscribed", "subscribing"],
  ...["membership", "trial", "plan", "premium", "registration", "registering", "registered"],
  ...["signing up", "signed up", "setting up", "joining", "welcome", "profile", "new password"],
  ...["compte", "mot de passe", "connexion", "commande", "abonnement", "essai", "inscription"],
  ...["inscrit", "bienvenue", "vérifiez", "validez", "confirmez", "vérification", "verify it's"],
  ...[
    "votre offre",
    "paiement",
    "achat",
    "réservation",
    "colis",
    "appareil",
    "facture",
    "expédition",
  ],
  ...["アカウント", "パスワード", "ログイン", "サインイン", "認証", "確認", "登録", "ようこそ"],
  ...["注文", "契約", "無料", "定期購入", "退会", "発送", "支払", "決済", "購入", "予約"],
  ...["サブスク", "プラン", "開設", "お届け", "受付", "領収"],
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
  if (OFFER.test(subject) || NOT_DONE.some((pattern) => pattern.test(subject))) return undefined;
  const kind = RULES.find(([, rules]) =>
    rules.some((rule) => rule.every((pattern) => pattern.test(subject))),
  )?.[0];
  return kind ?? (welcomesToSender(subject, mail.from) ? "account-created" : undefined);
}
