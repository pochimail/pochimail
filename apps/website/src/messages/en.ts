/** The website's own copy (the app's catalogs are not touched). `**bold**`, `` `code` `` and `[text](url)` are the only markup; `{repositoryUrl}` and `{privacyUrl}` are filled when a page renders. */
export const en = {
  "meta.home.title": "Pochimail: a private assistant for your email",
  "meta.home.description":
    "Pochimail is a free, open-source assistant that shows the big picture of your mailboxes and proposes cleanups. Your email never leaves your computer.",
  "meta.privacy.title": "Privacy policy | Pochimail",
  "meta.privacy.description":
    "What Pochimail does with your data: everything stays on your computer. Includes the Google API Services Limited Use statement.",
  "nav.skip": "Skip to the content",
  "nav.main": "Main",
  "nav.language": "Language",
  "nav.releases": "Releases",
  "nav.source": "Source",
  "nav.privacy": "Privacy policy",
  "footer.home":
    "This website sets no cookies and loads no third-party scripts, fonts or trackers.",
  "footer.privacy":
    "This website sets no cookies and loads no third-party scripts, fonts or trackers. It is hosted on GitHub Pages.",
  "home.lead":
    "A private assistant for the email accounts you already have. It shows the big picture of your mailboxes, flags what matters, proposes cleanups and saves your important documents.",
  "home.promiseLine": "**Your email never leaves your computer.**",
  "home.mascotAlt": "Pochi, the Pochimail assistant: a small plush envelope",
  "home.promise.title": "The privacy promise",
  "home.promise.1": "**Your email stays on this computer.** There is no Pochimail server.",
  "home.promise.2":
    "**Local AI only.** The models run on your device and are downloaded once, checked against a checksum.",
  "home.promise.3": "**No telemetry** and no crash reporting.",
  "home.promise.4":
    "**You decide.** Nothing changes without your approval unless you turn on Autopilot, which only does high-confidence, low-risk actions and tells you afterwards.",
  "home.promise.5":
    "**No email content is stored**: only ids, dates, counts and what Pochimail did.",
  "home.promise.details":
    "The details, including exactly which Google data the app uses, are in the [privacy policy]({privacyUrl}).",
  "home.about.title": "About",
  "home.about.body":
    "Pochimail is not a mail client: any single email opens in your usual mail app. Version 1 supports Gmail. It is free and open source (AGPL-3.0), and it is in early development.",
  "home.about.releases": "Releases",
  "home.about.source": "Source code",
  "home.about.privacy": "Privacy policy",
  "privacy.title": "Privacy policy",
  "privacy.updated": "Last updated: {date}.",
  "privacy.history":
    "Every version of this page is kept in the project's [public history]({historyUrl}).",
} as const;

export type SiteKey = keyof typeof en;
