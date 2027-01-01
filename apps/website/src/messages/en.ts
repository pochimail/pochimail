export const en = {
  "meta.home.title": "Pochimail: tidy your email on your own computer",
  "meta.home.description":
    "Pochimail is a free, open-source assistant that tidies your email on your own computer: see who is waiting on you and where you have accounts, clean up, unsubscribe and save documents. Your email stays with you.",
  "meta.privacy.title": "Privacy policy | Pochimail",
  "meta.privacy.description":
    "What Pochimail does with your data: it is processed on your computer. Includes the Google API Services Limited Use statement.",
  "meta.notFound.title": "Page not found | Pochimail",
  "nav.skip": "Skip to the content",
  "nav.main": "Main",
  "nav.language": "Language",
  "nav.privacy": "Privacy",
  "nav.codeSigning": "Code signing policy",
  footer: "No cookies, no trackers.",
  "home.title": "Tidy your email on your own computer",
  "home.lead": "Free and open source. No server, no cloud AI.",
  "home.providers": "Supported mailboxes",
  "home.providers.other": "IMAP",
  "home.jobs": "What Pochimail does",
  "home.scene.overview":
    "A letter drops through the door. In this example, 5 people are waiting on you, lumen.example for 9 days.",
  "home.scene.cleanup":
    "Envelopes slide into pigeonholes. In this example, 2,830 alert emails are archived once you approve, with Undo. You can also unsubscribe from newsletters, which can’t be undone, and move promotions to the Trash.",
  "home.scene.documents":
    "A document goes into a filing cabinet. In this example, invoices, payslips and contracts are ready to save.",
  "home.scene.connections":
    "Keys and tags hang above a parcel. In this example, 20 accounts, 3 subscriptions and 6 orders are listed.",
  "home.scene.activity":
    "A stamp marks the ledger. In this example, archiving and moving to the Trash can be undone; unsubscribing can’t.",
  "card.move.archive": "2,830 alert emails",
  "card.move.unsubscribe": "3 newsletters",
  "card.move.trash": "1,960 promotions",
  "card.archive.button": "Archive 2,830 emails",
  "card.archive.done": "Archived 2,830 emails",
  "card.day": "Dec 12",
  "card.log.archived": "2,830 emails",
  "card.log.trashed": "1,960 emails",
  "download.for": "Download for {os}",
  "download.macArm": "Mac with Apple silicon",
  "download.macIntel": "Mac with Intel",
  "download.more.mac": "Intel Mac, Windows, Linux",
  "download.more.mac-x64": "Apple silicon Mac, Windows, Linux",
  "download.more.windows": "Mac, Linux",
  "download.more.linux": "Mac, Windows, .deb, .rpm",
  "download.all": "All downloads",
  "download.checksums": "Checksums (SHA-256)",
  "download.verify": "Check your download",
  "download.verifyHow":
    "In the download folder, run the command for your system and compare the result with the checksum file.",
  "download.hashes": "SHA-256, version {version}",
  "download.unavailable": "Direct downloads are unavailable right now.",
  "download.releases": "All releases",
  "download.phone": "Pochimail runs on a computer. Open this page there.",
  "notFound.title": "This page isn’t here",
  "notFound.body": "The address may have changed.",
  "notFound.home": "Back to Pochimail",
  "privacy.title": "Privacy policy",
  "privacy.updated": "Last updated: {date}.",
  "privacy.history":
    "Every version of this page is kept in the project's [public history]({historyUrl}).",
} as const;

export type SiteKey = keyof typeof en;
