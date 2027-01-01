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
          "Email from any account is never sold, never used for advertising and never used to train a shared AI model.",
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
          "**Microsoft**, to sign you in and to read and organize your Outlook mail as you allow (see “Outlook.com” below).",
          "**Your mail provider’s IMAP server** (for example Yahoo’s or Apple’s), if you connect a mailbox that way, to sign you in and to read and organize your mail (see “Other mailboxes” below).",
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
    id: "imap",
    title: "Other mailboxes: Yahoo Mail, iCloud Mail and IMAP",
    blocks: [
      {
        p: "Yahoo Mail, iCloud Mail and other IMAP accounts need Pochimail 1.1.0 or later. You connect them with your email address and a password, typed into Pochimail. For Yahoo Mail and iCloud Mail it is an app password that you create on the provider’s site; for other services it is your password, or an app password if they offer one. Such a password usually opens the whole mailbox: Pochimail uses it only for what is described here.",
      },
      {
        ul: [
          "**Server:** the app connects from your computer straight to your provider’s IMAP server, over an encrypted (TLS) connection, and sends the password to that server only. For providers it knows, the server name comes from a list built into the app; otherwise you type the server and port. No lookup service is asked.",
          "**App password page:** for Yahoo Mail and iCloud Mail, a button can open the provider’s page in your browser. Nothing about your account is sent with it.",
          "**Reading:** your mail folders, except Trash, Junk and Drafts. To see what you deleted elsewhere, and when it shows senders, carries out an action or undoes one, it also looks in those.",
          "**Changing:** only what you approve: moving email to the Archive or Trash folder, creating an Archive or Trash folder if there is none, and adding labels. On a server without labels, only once you agree, it creates folders under Pochimail and moves Inbox and Archive email into them; your other mail apps show them too, and you can turn this off in Settings. As with Gmail, after you approve unsubscribing from a sender it may archive that sender’s email on its own, and you can undo it. It never deletes email permanently, never moves it to the Trash on its own and never sends email from your mailbox.",
        ],
      },
      {
        p: "Your email is then handled as Gmail is: sorted on your computer, under the same storage rules.",
      },
    ],
  },
  {
    id: "outlook",
    title: "Outlook.com",
    blocks: [
      {
        p: "Outlook.com accounts need Pochimail 1.1.0 or later. You sign in on Microsoft's page in your own browser, so Pochimail never sees your password. It asks for `Mail.ReadWrite` (read and organize your mail), `User.Read` (your address), `openid` and `offline_access` (stay connected). It does not ask to send mail. Work or school accounts may need an administrator to approve Pochimail.",
      },
      {
        ul: [
          "**Reading:** your mail folders, except Junk, Deleted Items, Drafts and Outbox. To see what you moved or deleted elsewhere, and when it carries out an action or undoes one, it also looks in Junk and Deleted Items.",
          "**Changing:** only what you approve: moving email to the Archive or Deleted Items folder and adding categories. As with Gmail, after you approve unsubscribing from a sender it may archive that sender’s email on its own, and you can undo it. It never deletes email permanently and never moves it to Deleted Items on its own.",
        ],
      },
      {
        p: "Your email is then handled as Gmail is: sorted on your computer, under the same storage rules.",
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
          "**Stored:** the address of each account you connect, message and thread ids (the provider’s, or for IMAP a hash computed from each message), the category and the reason for it, signal types and dates, sizes, whether you starred or flagged a message (or Gmail or your mail server marked it important), whether it is still in the inbox or in the trash, the labels Pochimail set, a keyed hash of each sender (not the address) and whether you have replied to them, the domain of each sender (such as example.com) and whether it writes from an account address, the type, size and kind of attachments, the kind of account email a message is, if it is one, the domain of each company you marked (Keep, Change address, Close or “Not mine”) with that mark, summary reports (counts, sizes, categories), the log of every action with how to undo it, sync positions, your settings, and where you saved documents.",
          "**Never stored:** subjects, snippets, message text, names and addresses in clear text, attachment names, unsubscribe links.",
        ],
      },
      {
        p: "Pochimail reads email subjects on your computer to recognise account emails: a new account, an address to verify, a password reset, a new sign-in, an order, a plan that started, a closed account. It keeps only that kind, never the subject. For mail that was there before, it asks your mail provider for the messages whose subject holds such words, a few at a time after each sync, until that older mail is covered.",
      },
      {
        p: "When a screen needs to show an email's sender or subject, the app fetches it from your mail provider at that moment and keeps it in memory only. The same goes for the list of all emails from a company. When you open one email, the app hands a link to your browser or your mail app; that link names the email, and the app neither stores nor logs it. If you ask Pochimail to save an attachment, it is written to a folder you choose, on your computer.",
      },
      {
        p: "The local database is encrypted. Its key is protected by your operating system (see below for Linux without a password manager).",
      },
    ],
  },
  {
    id: "tokens",
    title: "How sign-in tokens and passwords are stored",
    blocks: [
      {
        p: "The token that keeps a Gmail or Outlook account connected and, for other mailboxes, the password with the server name and port are saved on your computer in a file, encrypted with a key that your operating system protects (a key in the Keychain on macOS, Windows data protection, the system keyring on Linux). Short-lived Google and Microsoft access tokens stay in memory. Tokens and passwords are never written to logs.",
      },
      {
        p: "On Linux without a password manager, tokens and passwords are not saved: they stay in memory, and you sign in or type the password again each time you open the app. The database key is then a private file, so anyone who can read your files can open the database.",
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
          "**In Pochimail:** use *Remove account*. It deletes that account’s token or password and its local data; for Gmail it also revokes the access at Google. Documents you saved stay in the folder you chose.",
          "**At Google:** open your [Google Account permissions page](https://myaccount.google.com/permissions), choose Pochimail and remove its access.",
          "**At Microsoft:** remove Pochimail’s access at account.live.com/consent/Manage (for a work account, myapps.microsoft.com). Pochimail cannot revoke it for you.",
          "**At another mail provider:** delete the app password you created, or change your password. Pochimail cannot revoke it for you.",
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
