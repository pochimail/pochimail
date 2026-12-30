import { LIMITED_USE, type Policy } from "./types.ts";

export const policyEn: Policy = [
  {
    id: "short",
    title: "The short version",
    blocks: [
      {
        ul: [
          "Pochimail is a desktop app. Everything it does with your email happens on your computer.",
          "There is no Pochimail server. There is no telemetry and no crash reporting. Nothing is sent to the developer. If you unsubscribe, the request you confirm goes to the address in that sender's email.",
          "It never stores the subject, the text, the names or the addresses of your emails.",
          "Google data is never used to train an AI or machine-learning model, is never sold, and is never used for advertising.",
        ],
      },
    ],
  },
  {
    id: "where",
    title: "Where your data is processed",
    blocks: [
      {
        p: "Pochimail reads and sorts your email on your own computer, with models that run on that computer. The project runs no server that receives your email, your account details or your usage. The app contacts only the following, directly from your computer:",
      },
      {
        ul: [
          "**Google**, to sign you in and to read and organize your Gmail as you allow (see the next section).",
          "**GitHub**, in released builds, to check whether a newer version exists. This is a plain request for a small public file. It carries no account or mailbox data. If there is a newer version, the app tells you and opens the download page; it never installs anything by itself.",
          "**Hugging Face**, to download the on-device AI model files once. The download carries no mailbox data.",
          "**The unsubscribe address in a sender's email**, only after you confirm: the app sends a one-click unsubscribe request to that web address. Whoever runs it learns that your address is in use.",
        ],
      },
      {
        p: "Like any website or download, each of them sees your IP address when contacted. GitHub and Hugging Face receive nothing from your mailbox.",
      },
    ],
  },
  {
    id: "google-data",
    title: "Google data the app accesses, and why",
    blocks: [
      {
        p: "You connect a Gmail account with Google's sign-in page in your own browser. Pochimail never sees your Google password. It asks for the access it uses once, when you connect.",
      },
      {
        table: {
          head: ["Access", "When it is requested", "What it is used for"],
          rows: [
            [
              "`gmail.readonly`",
              "Not requested on its own: `gmail.modify` includes it.",
              "Reading your email, as described below.",
            ],
            [
              "`gmail.modify`",
              "When you connect an account.",
              "To read your email on your computer, so Pochimail can tell what needs you, what is clutter and which documents you may want to keep, and to carry out what you approve: archive, apply labels, and move email to Gmail's Trash. Nothing changes until you approve. If you approve unsubscribing from a sender, Pochimail may later archive that sender's email on its own, for example if they keep writing, and you can undo it. It never deletes anything permanently, and never moves email to the Trash on its own.",
            ],
            [
              "`gmail.send`",
              "Not requested today. Only if an unsubscribe-by-email feature is released, and only if you turn it on.",
              "To send the one unsubscribe email you confirm. Pochimail does not write or send any other email.",
            ],
            [
              "`openid` and `email`",
              "When you connect an account.",
              "To show which address is connected. Pochimail does not use the other profile data.",
            ],
          ],
        },
      },
      {
        p: "Pochimail never asks for permission to delete email permanently or for full access to your mailbox.",
      },
    ],
  },
  {
    id: "stored",
    title: "What is stored on your computer",
    blocks: [
      { p: "Pochimail keeps what it found and what it did, not your mail:" },
      {
        ul: [
          "**Stored:** the provider's message and thread ids, the category and the reason for it, signal types and dates, sizes, the labels Pochimail set, a keyed hash of each sender (not the address), the kind of account email a message is, if it is one, the domain of each company you marked (Keep, Change address, Close or “Not mine”) with that mark, summary reports (counts, sizes, categories), the log of every action with how to undo it, sync positions, your settings, and where you saved documents.",
          "**Never stored:** subjects, snippets, message text, names and addresses in clear text, attachment names, unsubscribe links.",
        ],
      },
      {
        p: "Pochimail reads email subjects on your computer to recognise account emails: a new account, an address to verify, a password reset, a new sign-in, an order, a plan that started, a closed account. It keeps only that kind, never the subject. For mail that was there before, it asks your mail provider for the messages whose subject holds such words, a few at a time after each sync, until that older mail is covered.",
      },
      {
        p: "When a screen needs to show an email's sender or subject, the app fetches it from Gmail at that moment and keeps it in memory only. If you ask Pochimail to save an attachment, it is written to a folder you choose, on your computer.",
      },
      {
        p: "The local database is encrypted. Its key is kept in your operating system's secure storage.",
      },
    ],
  },
  {
    id: "tokens",
    title: "How sign-in tokens are stored",
    blocks: [
      {
        p: "The token that keeps your account connected is stored on your computer in your operating system's secure storage (the Keychain on macOS, the Windows credential store, the system keyring on Linux). Short-lived access tokens stay in memory. Tokens are never written to logs. On a system without secure storage, Pochimail asks you how to protect the data and does not store tokens without your explicit choice.",
      },
    ],
  },
  {
    id: "models",
    title: "On-device models and learning",
    blocks: [
      {
        p: "Pochimail sorts email with rules and small AI models that run on your computer. Sorting happens entirely on the device: your email, and anything derived from it, is never sent away for it. **Google user data is not used to develop, improve or train any generalized AI or machine-learning model.** The app learns only from your own corrections, and keeps what it learns on your computer as rules attached to a sender hash and a category.",
      },
    ],
  },
  {
    id: "limited-use",
    title: "Google API Services User Data Policy: Limited Use",
    blocks: [
      {
        quote: LIMITED_USE.replace(
          "Google API Services User Data Policy",
          "[Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)",
        ),
      },
      { p: "In plain words:" },
      {
        ul: [
          "**No human reads your data**, unless you give your consent for specific messages, it is needed for security (for example to investigate abuse), or the law requires it. Today the project receives none of your data at all.",
          "**No transfer** of your Google data to anyone, except as needed to provide the features you use, for security, or to follow the law. Today the only thing sent on is the unsubscribe request you confirm, to the address in that sender's email.",
          "**No advertising.** Your data is never used to show ads, including personalized or interest-based ads.",
          "**No sale.** Your data is never sold.",
        ],
      },
    ],
  },
  {
    id: "control",
    title: "Revoke access and delete your data",
    blocks: [
      {
        ul: [
          "**In Pochimail:** use *Remove account*. It revokes the access at Google and deletes that account's tokens and local data. Documents you saved stay in the folder you chose.",
          "**At Google:** open your [Google Account permissions page](https://myaccount.google.com/permissions), choose Pochimail and remove its access.",
          "**Everything on this computer:** remove each account in the app, then delete Pochimail's application data folder (an uninstaller may leave it behind) and the folders where you saved documents, if you want those gone too.",
        ],
      },
      {
        p: "Because the project holds no copy of your data, there is nothing to delete on a server.",
      },
    ],
  },
  {
    id: "contact",
    title: "Changes and contact",
    blocks: [
      {
        p: "If this policy changes, this page is updated and the date above changes. Questions or requests about privacy: [{contactEmail}](mailto:{contactEmail}). The source code is public, so every statement here can be checked against it.",
      },
    ],
  },
];
