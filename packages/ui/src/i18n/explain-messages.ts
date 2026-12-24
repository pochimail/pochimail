const p = (text: string) => ({ text, params: [] as string[] });

export const explainMessages = {
  en: {
    "explain.tier.T0": p(
      "Pochimail uses simple rules on this computer, so it will propose fewer automatic actions.",
    ),
    "explain.tier.T1": p("Pochimail uses a small local model on this computer, fully offline."),
    "explain.tier.T2": p("Pochimail uses a stronger local model on this computer, fully offline."),
  },
  fr: {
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
