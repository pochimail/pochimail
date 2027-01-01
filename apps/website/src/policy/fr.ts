import { LIMITED_USE, type Policy } from "./types.ts";

export const policyFr: Policy = [
  {
    id: "short",
    title: "En bref",
    blocks: [
      {
        ul: [
          "Pochimail est une application de bureau. Tout ce qu’elle fait avec vos e-mails se passe sur votre ordinateur.",
          "Il n’y a aucun serveur Pochimail, aucune télémétrie et aucun rapport de plantage. Rien n’est envoyé au développeur. Si vous vous désabonnez, la demande que vous confirmez est envoyée à l’adresse indiquée dans l’e-mail de cet expéditeur.",
          "Elle ne conserve jamais l’objet, le texte, les noms ni les adresses de vos e-mails.",
          "Les e-mails de vos comptes, quels qu’ils soient, ne sont jamais vendus, ne servent jamais à la publicité ni à entraîner un modèle d’IA partagé.",
          "Les données Google ne servent jamais à entraîner une IA ou un modèle d’apprentissage automatique, ne sont jamais vendues et ne servent jamais à la publicité.",
        ],
      },
    ],
  },
  {
    id: "where",
    title: "Où vos données sont traitées",
    blocks: [
      {
        p: "Pochimail lit et trie vos e-mails sur votre propre ordinateur, avec des modèles qui tournent sur cet ordinateur. Le projet n’exploite aucun serveur qui reçoive vos e-mails, les détails de vos comptes ou votre usage. L’application ne contacte que les destinataires suivants, directement depuis votre ordinateur :",
      },
      {
        ul: [
          "**Google**, pour vous connecter et pour lire et organiser votre Gmail comme vous l’autorisez (voir la section suivante).",
          "**Microsoft**, pour vous connecter et lire et organiser vos e-mails Outlook comme vous l’autorisez (voir « Outlook.com » ci-dessous).",
          "**Le serveur IMAP de votre fournisseur de messagerie** (par exemple celui de Yahoo ou d’Apple), si vous connectez une boîte de cette façon, pour vous connecter et pour lire et organiser votre courrier (voir « Autres boîtes » ci-dessous).",
          "**GitHub**, dans les versions publiées, pour vérifier s’il existe une version plus récente. C’est une simple requête pour un petit fichier public, sans donnée de compte ni de boîte de messagerie. S’il existe une version plus récente, l’application vous le dit et ouvre la page de téléchargement ; elle n’installe jamais rien d’elle-même.",
          "**Hugging Face**, pour télécharger une seule fois les fichiers du modèle d’IA local. Le téléchargement ne transporte aucune donnée de boîte de messagerie.",
          "**L’adresse de désabonnement indiquée dans l’e-mail d’un expéditeur**, seulement après votre confirmation : l’application envoie à cette adresse web une demande de désabonnement en un clic. Celui qui la gère apprend que votre adresse est active.",
        ],
      },
      {
        p: "Comme pour tout site web ou téléchargement, chacun d’eux voit votre adresse IP quand l’application le contacte. GitHub et Hugging Face ne reçoivent rien de votre boîte de messagerie.",
      },
    ],
  },
  {
    id: "google-data",
    title: "Les données Google auxquelles l’application accède, et pourquoi",
    blocks: [
      {
        p: "Vous connectez un compte Gmail via la page de connexion de Google, dans votre propre navigateur. Pochimail ne voit jamais votre mot de passe Google. Elle demande l’accès qu’elle utilise en une fois, quand vous connectez le compte.",
      },
      {
        table: {
          head: ["Accès", "Quand il est demandé", "À quoi il sert"],
          rows: [
            [
              "`gmail.readonly`",
              "Jamais demandé séparément : `gmail.modify` l’inclut.",
              "Lire vos e-mails, comme décrit ci-dessous.",
            ],
            [
              "`gmail.modify`",
              "Quand vous connectez un compte.",
              "Lire vos e-mails sur votre ordinateur, pour que Pochimail distingue ce qui vous concerne, ce qui encombre et les documents que vous voudrez peut-être garder, et effectuer ce que vous approuvez : archiver, appliquer des libellés et déplacer des e-mails vers la corbeille de Gmail. Rien ne change sans votre accord. Si vous approuvez le désabonnement d’un expéditeur, Pochimail peut ensuite archiver ses e-mails de lui-même, par exemple s’il continue d’écrire, et vous pouvez l’annuler. Pochimail ne supprime jamais rien définitivement et ne met jamais d’e-mail à la corbeille de lui-même.",
            ],
            [
              "`gmail.send`",
              "Non demandé aujourd’hui. Seulement si une fonction de désabonnement par e-mail est publiée, et seulement si vous l’activez.",
              "Envoyer l’unique e-mail de désabonnement que vous confirmez. Pochimail n’écrit ni n’envoie aucun autre e-mail.",
            ],
            [
              "`openid` et `email`",
              "Quand vous connectez un compte.",
              "Afficher l’adresse connectée. Pochimail n’utilise pas les autres données du profil.",
            ],
          ],
        },
      },
      {
        p: "Pochimail ne demande jamais l’autorisation de supprimer définitivement des e-mails ni un accès complet à votre boîte de messagerie.",
      },
    ],
  },
  {
    id: "imap",
    title: "Autres boîtes : Yahoo Mail, iCloud Mail et IMAP",
    blocks: [
      {
        p: "Les comptes Yahoo Mail, iCloud Mail et autres comptes IMAP nécessitent Pochimail 1.1.0 ou une version ultérieure. Vous les connectez avec votre adresse e-mail et un mot de passe, saisi dans Pochimail. Pour Yahoo Mail et iCloud Mail, il s’agit d’un mot de passe d’application que vous créez sur le site du fournisseur ; pour les autres services, de votre mot de passe, ou d’un mot de passe d’application s’ils en proposent. Un tel mot de passe ouvre en général toute la boîte : Pochimail ne s’en sert que pour ce qui est décrit ici.",
      },
      {
        ul: [
          "**Serveur :** l’application se connecte depuis votre ordinateur directement au serveur IMAP de votre fournisseur, par une connexion chiffrée (TLS), et n’envoie le mot de passe qu’à ce serveur. Pour les fournisseurs qu’elle connaît, le nom du serveur vient d’une liste intégrée à l’application ; sinon, vous saisissez le serveur et le port. Aucun service de recherche n’est interrogé.",
          "**Page du mot de passe d’application :** pour Yahoo Mail et iCloud Mail, un bouton peut ouvrir la page du fournisseur dans votre navigateur. Aucune information sur votre compte n’y est envoyée.",
          "**Lecture :** vos dossiers de courrier, sauf la corbeille, les indésirables et les brouillons. Pour voir ce que vous avez supprimé ailleurs, et pour afficher des expéditeurs, effectuer une action ou l’annuler, elle consulte aussi ceux-là.",
          "**Modifications :** uniquement ce que vous approuvez : déplacer des e-mails vers le dossier d’archives ou la corbeille, créer un dossier d’archives ou une corbeille s’il n’y en a pas, et ajouter des libellés. Sur un serveur sans libellés, et seulement avec votre accord, elle crée des dossiers sous Pochimail et y déplace des e-mails de la boîte de réception et des archives ; vos autres applications de messagerie les affichent aussi, et vous pouvez le désactiver dans les réglages. Comme avec Gmail, après que vous avez approuvé le désabonnement d’un expéditeur, elle peut archiver ses e-mails d’elle-même, et vous pouvez l’annuler. Elle ne supprime jamais rien définitivement, ne met jamais d’e-mail à la corbeille d’elle-même et n’envoie jamais d’e-mail depuis votre boîte.",
        ],
      },
      {
        p: "Vos e-mails sont ensuite traités comme ceux de Gmail : triés sur votre ordinateur, avec les mêmes règles de conservation.",
      },
    ],
  },
  {
    id: "outlook",
    title: "Outlook.com",
    blocks: [
      {
        p: "Les comptes Outlook.com demandent Pochimail 1.1.0 ou plus récent. Vous vous connectez sur la page de Microsoft, dans votre navigateur : Pochimail ne voit jamais votre mot de passe. Elle demande `Mail.ReadWrite` (lire et organiser vos e-mails), `User.Read` (votre adresse), `openid` et `offline_access` (rester connectée). Elle ne demande pas à envoyer d’e-mails. Un compte professionnel ou scolaire peut demander l’approbation de Pochimail par un administrateur.",
      },
      {
        ul: [
          "**Lecture :** vos dossiers d’e-mails, sauf Courrier indésirable, Éléments supprimés, Brouillons et Boîte d’envoi. Pour voir ce que vous avez déplacé ou supprimé ailleurs, et quand elle exécute ou annule une action, elle regarde aussi dans Courrier indésirable et Éléments supprimés.",
          "**Modifications :** seulement ce que vous approuvez : déplacer des e-mails vers le dossier Archive ou Éléments supprimés et ajouter des catégories. Comme avec Gmail, une fois que vous avez approuvé le désabonnement d’un expéditeur, elle peut archiver d’elle-même ses e-mails, et vous pouvez l’annuler. Elle ne supprime jamais un e-mail définitivement et ne le déplace jamais d’elle-même vers Éléments supprimés.",
        ],
      },
      {
        p: "Vos e-mails sont ensuite traités comme ceux de Gmail : triés sur votre ordinateur, avec les mêmes règles de conservation.",
      },
    ],
  },
  {
    id: "stored",
    title: "Ce qui est conservé sur votre ordinateur",
    blocks: [
      { p: "Pochimail conserve ce qu’elle a trouvé et ce qu’elle a fait, pas votre courrier :" },
      {
        ul: [
          "**Conservé :** l’adresse de chaque compte que vous connectez, les identifiants de messages et de fils (ceux du fournisseur ou, en IMAP, une empreinte calculée à partir de chaque message), la catégorie et sa raison, les types et dates de signaux, les tailles, le fait que vous ayez suivi ou marqué un message (ou que Gmail ou votre serveur de messagerie l’ait marqué important), le fait qu’il soit encore dans la boîte de réception ou dans la corbeille, les libellés posés par Pochimail, une empreinte à clé de chaque expéditeur (pas l’adresse) et le fait que vous lui ayez répondu ou non, le domaine de chaque expéditeur (par exemple example.com) et le fait qu’il écrive ou non depuis une adresse de compte, le format, la taille et la nature des pièces jointes, le type d’un e-mail de compte quand c’en est un, le domaine de chaque entreprise que vous avez marquée (Garder, Changer d’adresse, Fermer le compte ou « Ce n’est pas moi ») avec cette marque, des rapports de synthèse (totaux, tailles, catégories), le journal de chaque action avec la manière de l’annuler, les positions de synchronisation, vos réglages et l’endroit où vous avez enregistré des documents.",
          "**Jamais conservé :** objets, extraits, texte des messages, noms et adresses en clair, noms de pièces jointes, liens de désabonnement.",
        ],
      },
      {
        p: "Pochimail lit l’objet des e-mails sur votre ordinateur pour reconnaître les e-mails de compte : compte créé, adresse à vérifier, mot de passe réinitialisé, nouvelle connexion, commande, abonnement commencé, compte fermé. Elle ne garde que ce type, jamais l’objet. Pour le courrier déjà présent, elle demande à votre fournisseur de messagerie les messages dont l’objet contient de tels mots, quelques-uns à la fois après chaque synchronisation, jusqu’à avoir couvert cet ancien courrier.",
      },
      {
        p: "Quand un écran doit afficher l’expéditeur ou l’objet d’un e-mail, l’application le récupère auprès de votre fournisseur de messagerie à cet instant et ne le garde qu’en mémoire. Il en va de même pour la liste de tous les e-mails d’une entreprise. Quand vous ouvrez un e-mail, l’application transmet un lien à votre navigateur ou à votre application de messagerie ; ce lien désigne l’e-mail, et l’application ne le garde ni ne le journalise. Si vous demandez à Pochimail d’enregistrer une pièce jointe, elle est écrite dans un dossier de votre choix, sur votre ordinateur.",
      },
      {
        p: "La base de données locale est chiffrée. Sa clé est protégée par votre système d’exploitation (voir ci-dessous le cas de Linux sans gestionnaire de mots de passe).",
      },
    ],
  },
  {
    id: "tokens",
    title: "Comment les jetons et les mots de passe sont conservés",
    blocks: [
      {
        p: "Le jeton qui maintient un compte Gmail ou Outlook connecté et, pour les autres boîtes, le mot de passe avec le nom et le port du serveur sont enregistrés sur votre ordinateur dans un fichier, chiffré avec une clé que protège votre système d’exploitation (une clé dans le Trousseau sur macOS, la protection des données de Windows, le trousseau du système sous Linux). Les jetons d’accès Google et Microsoft de courte durée restent en mémoire. Ni les jetons ni les mots de passe ne sont écrits dans les journaux.",
      },
      {
        p: "Sous Linux sans gestionnaire de mots de passe, les jetons et les mots de passe ne sont pas enregistrés : ils restent en mémoire, et vous vous reconnectez ou ressaisissez le mot de passe à chaque ouverture de l’application. La clé de la base de données est alors un fichier privé : toute personne capable de lire vos fichiers peut ouvrir la base.",
      },
    ],
  },
  {
    id: "models",
    title: "Modèles locaux et apprentissage",
    blocks: [
      {
        p: "Pochimail trie les e-mails avec des règles et de petits modèles d’IA qui tournent sur votre ordinateur. Le tri se fait entièrement sur l’appareil : vos e-mails, et tout ce qui en est dérivé, ne sont jamais envoyés ailleurs pour cela. **Les données d’utilisateur Google ne servent pas à développer, améliorer ni entraîner un modèle d’IA ou d’apprentissage automatique généraliste.** L’application n’apprend que de vos propres corrections, et garde ce qu’elle apprend sur votre ordinateur sous forme de règles liées à une empreinte d’expéditeur et à une catégorie.",
      },
    ],
  },
  {
    id: "limited-use",
    title: "Règlement sur les données utilisateur des services d’API Google : utilisation limitée",
    blocks: [
      {
        quote: LIMITED_USE.replace(
          "Google API Services User Data Policy",
          "[Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)",
        ),
      },
      { p: "(Cette déclaration est donnée en anglais, telle que Google l’exige.) En clair :" },
      {
        ul: [
          "**Aucun humain ne lit vos données**, sauf si vous y consentez pour des messages précis, si la sécurité l’exige (par exemple pour enquêter sur un abus) ou si la loi l’impose. Aujourd’hui, le projet ne reçoit aucune de vos données.",
          "**Aucun transfert** de vos données Google à qui que ce soit, sauf pour fournir les fonctions que vous utilisez, pour la sécurité ou pour respecter la loi. Aujourd’hui, seule la demande de désabonnement que vous confirmez est transmise, à l’adresse indiquée dans l’e-mail de cet expéditeur.",
          "**Aucune publicité.** Vos données ne servent jamais à afficher des annonces, y compris personnalisées ou basées sur vos centres d’intérêt.",
          "**Aucune vente.** Vos données ne sont jamais vendues.",
        ],
      },
    ],
  },
  {
    id: "control",
    title: "Révoquer l’accès et supprimer vos données",
    blocks: [
      {
        ul: [
          "**Dans Pochimail :** utilisez *Retirer le compte*. Cela supprime le jeton ou le mot de passe de ce compte ainsi que ses données locales ; pour Gmail, cela révoque aussi l’accès chez Google. Les documents enregistrés restent dans le dossier que vous avez choisi.",
          "**Chez Google :** ouvrez la [page des autorisations de votre compte Google](https://myaccount.google.com/permissions), choisissez Pochimail et retirez son accès.",
          "**Chez Microsoft :** retirez l’accès de Pochimail sur account.live.com/consent/Manage (pour un compte professionnel, myapps.microsoft.com). Pochimail ne peut pas le révoquer pour vous.",
          "**Chez un autre fournisseur :** supprimez le mot de passe d’application que vous avez créé, ou changez votre mot de passe. Pochimail ne peut pas le révoquer à votre place.",
          "**Tout sur cet ordinateur :** retirez chaque compte dans l’application, puis effacez le dossier de données de Pochimail (un désinstalleur peut le laisser) et les dossiers où vous avez enregistré des documents, si vous voulez aussi les supprimer.",
        ],
      },
      {
        p: "Comme le projet ne détient aucune copie de vos données, il n’y a rien à supprimer sur un serveur.",
      },
    ],
  },
  {
    id: "contact",
    title: "Modifications et contact",
    blocks: [
      {
        p: "Si cette politique change, cette page est mise à jour et la date ci-dessus change. Questions ou demandes sur la confidentialité : [{contactEmail}](mailto:{contactEmail}). Le code source est public : chaque affirmation ici peut donc être vérifiée.",
      },
    ],
  },
];
