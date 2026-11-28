/**
 * Explanations per locale: one line for each reason code and signal, and plain words for what each hardware tier can do.
 * No sender, address or subject is ever part of them (ADR 0014). Plain objects, so the catalogs can spread them in.
 */
const p = (text: string) => ({ text, params: [] as string[] });

export const explainMessages = {
  en: {
    "explain.reason.rules.transactional-sender": p(
      "Looks like a receipt or account message, by its sender",
    ),
    "explain.reason.rules.promotion-sender": p("Looks like a promotion, by its sender"),
    "explain.reason.rules.newsletter-sender": p("Looks like a newsletter, by its sender"),
    "explain.reason.rules.notification-sender": p("Looks like an automatic update, by its sender"),
    "explain.reason.rules.automated-sender": p("Sent by an automatic address"),
    "explain.reason.rules.bulk-headers": p("Sent to many people, with an unsubscribe link"),
    "explain.reason.rules.person-sender": p("Looks like it was written by a person"),
    "explain.reason.rules.unsure": p("Not sure yet, so it is kept safe"),
    "explain.reason.heads.personal": p("Reads like a message from a person"),
    "explain.reason.heads.transactional": p("Reads like a receipt, booking or account message"),
    "explain.reason.heads.notification": p("Reads like an automatic update"),
    "explain.reason.heads.newsletter": p("Reads like a newsletter"),
    "explain.reason.heads.promotion": p("Reads like a promotion"),
    "explain.reason.learned": p("You told me how to file mail like this"),
    "explain.signal.needs-reply": p("waiting for your reply"),
    "explain.signal.waiting-on-them": p("you are waiting for an answer"),
    "explain.signal.important-sender": p("from someone important to you"),
    "explain.signal.has-document": p("has a document"),
    "explain.signal.time-sensitive": p("has a date that matters"),
    "explain.signal.old-never-opened": p("old and never opened"),
    "explain.tier.T0": p(
      "Pochimail uses simple rules on this computer, so it will propose fewer automatic actions.",
    ),
    "explain.tier.T1": p("Pochimail uses a small local model on this computer, fully offline."),
    "explain.tier.T2": p("Pochimail uses a stronger local model on this computer, fully offline."),
  },
  fr: {
    "explain.reason.rules.transactional-sender": p(
      "Ressemble à un reçu ou un message de compte, d’après l’expéditeur",
    ),
    "explain.reason.rules.promotion-sender": p("Ressemble à une promotion, d’après l’expéditeur"),
    "explain.reason.rules.newsletter-sender": p(
      "Ressemble à une lettre d’information, d’après l’expéditeur",
    ),
    "explain.reason.rules.notification-sender": p(
      "Ressemble à une mise à jour automatique, d’après l’expéditeur",
    ),
    "explain.reason.rules.automated-sender": p("Envoyé par une adresse automatique"),
    "explain.reason.rules.bulk-headers": p(
      "Envoyé à beaucoup de monde, avec un lien de désabonnement",
    ),
    "explain.reason.rules.person-sender": p("Semble écrit par une personne"),
    "explain.reason.rules.unsure": p("Pas encore sûr, donc mis à l’abri"),
    "explain.reason.heads.personal": p("Se lit comme un message d’une personne"),
    "explain.reason.heads.transactional": p(
      "Se lit comme un reçu, une réservation ou un message de compte",
    ),
    "explain.reason.heads.notification": p("Se lit comme une mise à jour automatique"),
    "explain.reason.heads.newsletter": p("Se lit comme une lettre d’information"),
    "explain.reason.heads.promotion": p("Se lit comme une promotion"),
    "explain.reason.learned": p("Vous m’avez dit comment classer ce genre d’emails"),
    "explain.signal.needs-reply": p("attend votre réponse"),
    "explain.signal.waiting-on-them": p("vous attendez une réponse"),
    "explain.signal.important-sender": p("d’une personne importante pour vous"),
    "explain.signal.has-document": p("contient un document"),
    "explain.signal.time-sensitive": p("contient une date importante"),
    "explain.signal.old-never-opened": p("ancien et jamais ouvert"),
    "explain.tier.T0": p(
      "Pochimail utilise des règles simples sur cet ordinateur, donc il proposera moins d’actions automatiques.",
    ),
    "explain.tier.T1": p(
      "Pochimail utilise un petit modèle local sur cet ordinateur, entièrement hors ligne.",
    ),
    "explain.tier.T2": p(
      "Pochimail utilise un modèle local plus puissant sur cet ordinateur, entièrement hors ligne.",
    ),
  },
  ja: {
    "explain.reason.rules.transactional-sender": p(
      "送信元から、領収書やアカウントのメールに見えます",
    ),
    "explain.reason.rules.promotion-sender": p("送信元から、宣伝メールに見えます"),
    "explain.reason.rules.newsletter-sender": p("送信元から、ニュースレターに見えます"),
    "explain.reason.rules.notification-sender": p("送信元から、自動の通知に見えます"),
    "explain.reason.rules.automated-sender": p("自動送信のアドレスから届いています"),
    "explain.reason.rules.bulk-headers": p("多くの人に送られ、配信停止リンクがあります"),
    "explain.reason.rules.person-sender": p("個人が書いたメールに見えます"),
    "explain.reason.rules.unsure": p("まだ判断できないため、安全に保管しています"),
    "explain.reason.heads.personal": p("個人からのメッセージのようです"),
    "explain.reason.heads.transactional": p("領収書や予約、アカウントのメールのようです"),
    "explain.reason.heads.notification": p("自動の通知のようです"),
    "explain.reason.heads.newsletter": p("ニュースレターのようです"),
    "explain.reason.heads.promotion": p("宣伝メールのようです"),
    "explain.reason.learned": p("このようなメールの振り分け方を教えていただきました"),
    "explain.signal.needs-reply": p("返信を待っています"),
    "explain.signal.waiting-on-them": p("返事を待っています"),
    "explain.signal.important-sender": p("あなたにとって大切な人から"),
    "explain.signal.has-document": p("書類があります"),
    "explain.signal.time-sensitive": p("大事な日付があります"),
    "explain.signal.old-never-opened": p("古く、一度も開かれていません"),
    "explain.tier.T0": p(
      "このコンピューターではPochimailは簡単なルールを使うため、自動の提案は少なくなります。",
    ),
    "explain.tier.T1": p(
      "このコンピューターではPochimailは小さなローカルモデルを使い、完全にオフラインで動きます。",
    ),
    "explain.tier.T2": p(
      "このコンピューターではPochimailはより強力なローカルモデルを使い、完全にオフラインで動きます。",
    ),
  },
};
