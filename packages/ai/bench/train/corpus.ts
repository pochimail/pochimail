// Synthetic multilingual corpus (English, French, Japanese) for the decision heads (#286).
// Licence: written for this repository and released with it (AGPL-3.0-only). Every sender is on an
// example.* domain and every name is invented: no real mail, address or person (ADR 0014, AGENTS.md §16).
import type { EmailType } from "@pochimail/classification/model/email-type";

export const CORPUS_LANGUAGES = ["en", "fr", "ja"] as const;
type CorpusLanguage = (typeof CORPUS_LANGUAGES)[number];

export interface CorpusEmail {
  readonly language: CorpusLanguage;
  readonly type: EmailType;
  readonly from: string;
  readonly subject: string;
  readonly snippet: string;
  readonly hasListUnsubscribe: boolean;
}

interface Template {
  readonly subjects: readonly string[];
  readonly bodies: readonly string[];
  readonly senders: readonly string[];
  readonly bulk: boolean;
}

// {n} is filled per email.
const T: Record<EmailType, Record<CorpusLanguage, Template>> = {
  personal: {
    en: {
      subjects: ["Dinner on Saturday?", "Re: the plan", "Quick question", "Photos from the trip"],
      bodies: [
        "Hi, are you free on Saturday evening? Let me know what you think.",
        "Thanks for sending this over. I have two questions, could we talk tomorrow?",
        "I loved the photos! Come over next weekend and tell me everything.",
      ],
      senders: ["alice@example.org", "ben@example.net", "chloe@example.org"],
      bulk: false,
    },
    fr: {
      subjects: ["Dîner samedi ?", "Re : le projet", "Une petite question", "Photos du voyage"],
      bodies: [
        "Salut, tu es libre samedi soir ? Dis-moi ce que tu en penses.",
        "Merci pour ton message. J'ai deux questions, on peut s'appeler demain ?",
        "J'adore les photos ! Passe nous voir le week-end prochain.",
      ],
      senders: ["alice@example.org", "benoit@example.net", "chloe@example.org"],
      bulk: false,
    },
    ja: {
      subjects: ["土曜日の夕食", "Re: 計画について", "ちょっと質問", "旅行の写真"],
      bodies: [
        "こんにちは、土曜の夜は空いていますか?ご都合を教えてください。",
        "送ってくれてありがとう。質問が二つあります。明日話せますか?",
        "写真、とても良かったです。来週末に遊びに来てください。",
      ],
      senders: ["sato@example.org", "tanaka@example.net", "yamada@example.org"],
      bulk: false,
    },
  },
  transactional: {
    en: {
      subjects: [
        "Your order #{n} has shipped",
        "Receipt for your payment",
        "Your booking is confirmed",
        "Your statement is ready",
      ],
      bodies: [
        "Thank you for your order. Your package is on its way and will arrive in 3 days. Tracking number inside.",
        "We received your payment. Your receipt and invoice are attached for your records.",
        "Your reservation is confirmed. Check-in starts at 3 pm. Booking reference below.",
      ],
      senders: [
        "orders@shop.example.com",
        "billing@bank.example.net",
        "bookings@travel.example.org",
      ],
      bulk: false,
    },
    fr: {
      subjects: [
        "Votre commande n°{n} a été expédiée",
        "Reçu de votre paiement",
        "Votre réservation est confirmée",
        "Votre relevé est disponible",
      ],
      bodies: [
        "Merci pour votre commande. Votre colis est en route et arrivera sous 3 jours. Numéro de suivi ci-joint.",
        "Nous avons bien reçu votre paiement. Votre reçu et votre facture sont joints.",
        "Votre réservation est confirmée. L'arrivée est possible dès 15 h. Référence ci-dessous.",
      ],
      senders: [
        "commandes@boutique.example.com",
        "facturation@banque.example.net",
        "reservations@voyage.example.org",
      ],
      bulk: false,
    },
    ja: {
      subjects: [
        "ご注文{n}の発送のお知らせ",
        "お支払いの領収書",
        "ご予約が確定しました",
        "明細書をご確認ください",
      ],
      bodies: [
        "ご注文ありがとうございます。商品は発送済みで、3日以内に到着します。追跡番号は下記です。",
        "お支払いを確認しました。領収書と請求書を添付しています。",
        "ご予約が確定しました。チェックインは15時からです。予約番号は下記です。",
      ],
      senders: ["orders@shop.example.jp", "billing@bank.example.jp", "booking@travel.example.jp"],
      bulk: false,
    },
  },
  notification: {
    en: {
      subjects: [
        "New sign-in to your account",
        "Your verification code is {n}",
        "Someone commented on your post",
        "Reminder: meeting at 10:00",
      ],
      bodies: [
        "We noticed a new sign-in from a new device. If this was you, no action is needed.",
        "Use this code to finish signing in. It expires in 10 minutes. Do not share it.",
        "A new comment was added to your post. Open the app to reply.",
      ],
      senders: [
        "no-reply@accounts.example.com",
        "notifications@social.example.net",
        "alerts@calendar.example.org",
      ],
      bulk: false,
    },
    fr: {
      subjects: [
        "Nouvelle connexion à votre compte",
        "Votre code de vérification est {n}",
        "Quelqu'un a commenté votre publication",
        "Rappel : réunion à 10 h",
      ],
      bodies: [
        "Nous avons détecté une connexion depuis un nouvel appareil. Si c'était vous, aucune action n'est requise.",
        "Utilisez ce code pour terminer la connexion. Il expire dans 10 minutes. Ne le partagez pas.",
        "Un nouveau commentaire a été ajouté à votre publication. Ouvrez l'application pour répondre.",
      ],
      senders: [
        "no-reply@comptes.example.com",
        "notifications@social.example.net",
        "alertes@agenda.example.org",
      ],
      bulk: false,
    },
    ja: {
      subjects: [
        "新しいサインインのお知らせ",
        "認証コードは{n}です",
        "投稿にコメントがありました",
        "リマインダー:10時の会議",
      ],
      bodies: [
        "新しい端末からのサインインを検出しました。ご本人の場合、操作は不要です。",
        "このコードでサインインを完了してください。10分で無効になります。他人に教えないでください。",
        "投稿に新しいコメントが付きました。アプリを開いて返信できます。",
      ],
      senders: [
        "no-reply@accounts.example.jp",
        "notify@social.example.jp",
        "alerts@calendar.example.jp",
      ],
      bulk: false,
    },
  },
  newsletter: {
    en: {
      subjects: [
        "This week in design",
        "The Weekly Digest #{n}",
        "Five stories worth your time",
        "Our monthly letter",
      ],
      bodies: [
        "In this issue: three articles we loved, a reader question and our picks of the week. Unsubscribe at any time.",
        "Welcome to this week's digest. Read the top stories below. You are receiving this newsletter because you subscribed.",
        "Here is what we read this month, plus a short interview with a local maker. View in browser.",
      ],
      senders: [
        "newsletter@weekly.example.com",
        "digest@design.example.net",
        "letters@journal.example.org",
      ],
      bulk: true,
    },
    fr: {
      subjects: [
        "Cette semaine en design",
        "La lettre hebdo n°{n}",
        "Cinq histoires à lire",
        "Notre lettre mensuelle",
      ],
      bodies: [
        "Au sommaire : trois articles coups de cœur, une question de lecteur et nos choix de la semaine. Désabonnement à tout moment.",
        "Bienvenue dans la lettre de la semaine. Lisez les articles ci-dessous. Vous recevez cette lettre car vous êtes abonné.",
        "Voici ce que nous avons lu ce mois-ci, avec un court entretien avec un artisan local. Voir dans le navigateur.",
      ],
      senders: [
        "lettre@hebdo.example.com",
        "digest@design.example.net",
        "lettres@journal.example.org",
      ],
      bulk: true,
    },
    ja: {
      subjects: [
        "今週のデザイン通信",
        "週刊ダイジェスト第{n}号",
        "読んでおきたい5つの記事",
        "月刊ニュースレター",
      ],
      bodies: [
        "今号の内容:おすすめ記事3本、読者からの質問、今週の選び。配信停止はいつでも可能です。",
        "今週のダイジェストへようこそ。注目の記事は下記です。このメールは購読登録により配信されています。",
        "今月読んだ記事と、地元の職人へのインタビューをお届けします。ブラウザで表示。",
      ],
      senders: ["news@weekly.example.jp", "digest@design.example.jp", "letter@journal.example.jp"],
      bulk: true,
    },
  },
  promotion: {
    en: {
      subjects: [
        "50% off this weekend only",
        "Flash sale: ends tonight",
        "A special offer just for you",
        "Free shipping on everything",
      ],
      bodies: [
        "Don't miss our biggest sale of the year. Use code SAVE{n} at checkout. Limited time only. Shop now.",
        "Last chance! Up to 70% off selected items. Offer ends tonight. Unsubscribe from promotions.",
        "As a valued customer, enjoy an exclusive discount on your next purchase. Buy now and save.",
      ],
      senders: [
        "deals@store.example.com",
        "offers@fashion.example.net",
        "promo@gadgets.example.org",
      ],
      bulk: true,
    },
    fr: {
      subjects: [
        "-50 % ce week-end seulement",
        "Vente flash : se termine ce soir",
        "Une offre rien que pour vous",
        "Livraison offerte sur tout",
      ],
      bodies: [
        "Ne manquez pas notre plus grande vente de l'année. Code SAVE{n} à la caisse. Durée limitée. Découvrez.",
        "Dernière chance ! Jusqu'à -70 % sur une sélection. L'offre se termine ce soir. Se désabonner des promotions.",
        "Client fidèle, profitez d'une remise exclusive sur votre prochain achat. Achetez maintenant.",
      ],
      senders: [
        "promos@magasin.example.com",
        "offres@mode.example.net",
        "promo@gadgets.example.org",
      ],
      bulk: true,
    },
    ja: {
      subjects: [
        "今週末だけ50%オフ",
        "タイムセール:本日終了",
        "あなただけの特別なご案内",
        "全品送料無料",
      ],
      bodies: [
        "年に一度の大セールをお見逃しなく。お会計時にクーポンコードSAVE{n}を入力。期間限定。今すぐ購入。",
        "最後のチャンス!対象商品が最大70%オフ。本日終了。配信停止はこちら。",
        "大切なお客様へ、次回のお買い物で使える特別割引をご用意しました。今すぐお得に。",
      ],
      senders: ["deals@store.example.jp", "offers@fashion.example.jp", "promo@gadgets.example.jp"],
      bulk: true,
    },
  },
};

/** Seeded mulberry32: the same seed gives the same sequence on every platform. */
function createRng(seed: number): { int(min: number, max: number): number } {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { int: (min, max) => min + Math.floor(next() * (max - min + 1)) };
}

/** The same seed gives the same corpus, byte for byte. */
export function buildCorpus(seed: number, perTypeAndLanguage: number): CorpusEmail[] {
  const rng = createRng(seed);
  const out: CorpusEmail[] = [];
  for (const [type, languages] of Object.entries(T) as [EmailType, (typeof T)[EmailType]][])
    for (const language of CORPUS_LANGUAGES) {
      const t = languages[language];
      for (let i = 0; i < perTypeAndLanguage; i++) {
        const n = String(rng.int(1000, 9999));
        const pick = <X>(list: readonly X[]): X => list[rng.int(0, list.length - 1)] as X;
        out.push({
          language,
          type,
          from: pick(t.senders),
          subject: pick(t.subjects).replaceAll("{n}", n),
          snippet: pick(t.bodies).replaceAll("{n}", n),
          hasListUnsubscribe: t.bulk,
        });
      }
    }
  return out;
}
