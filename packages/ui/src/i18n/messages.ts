import { activityLogMessages } from "./activity-log-messages.ts";
import { activityMessages } from "./activity-messages.ts";
import { aiModelMessages } from "./ai-model-messages.ts";
import { cleanupDoneMessages } from "./cleanup-done-messages.ts";
import { cleanupMessages } from "./cleanup-messages.ts";
import { cleanupReadingMessages } from "./cleanup-reading-messages.ts";
import { connectMessages } from "./connect-messages.ts";
import { documentsDetailsMessages } from "./documents-details-messages.ts";
import { documentsIssuerMessages } from "./documents-issuer-messages.ts";
import { documentsMessages } from "./documents-messages.ts";
import { documentsOtherMessages } from "./documents-other-messages.ts";
import { documentsStatesMessages } from "./documents-states-messages.ts";
import { errorMessages } from "./error-messages.ts";
import { explainMessages } from "./explain-messages.ts";
import { menuMessages } from "./menu-messages.ts";
import { modelsMessages } from "./models-messages.ts";
import { overviewGlanceMessages } from "./overview-glance-messages.ts";
import { overviewMailboxMessages } from "./overview-mailbox-messages.ts";
import { overviewMessages } from "./overview-messages.ts";
import { overviewPlanMessages } from "./overview-plan-messages.ts";
import { pochimailNotificationMessages } from "./pochimail-notification-messages.ts";
import { reviewListMessages } from "./review-list-messages.ts";
import { scanMessages } from "./scan-messages.ts";
import { sectionConfirmMessages } from "./section-confirm-messages.ts";
import { sectionMessages } from "./section-messages.ts";
import { sectionPlanMessages } from "./section-plan-messages.ts";
import { settingsMessages } from "./settings-messages.ts";
import { sizeMessages } from "./size-messages.ts";
import { storageMessages } from "./storage-messages.ts";
import { waitingSheetMessages } from "./waiting-sheet-messages.ts";
import { whatsNewMessages } from "./whats-new-messages.ts";

export const USER_LOCALES = ["en", "fr", "ja"] as const;
export type UserLocale = (typeof USER_LOCALES)[number];
export type Locale = UserLocale | "pseudo";

export type MessageEntry = { readonly text: string; readonly params: readonly string[] };

export const entry = <const Params extends readonly string[]>(text: string, params: Params) => ({
  text,
  params,
});

export const messages = {
  "action.close": entry("Close", []),
  "action.undo": entry("Undo", []),
  "action.backToOverview": entry("Back to overview", []),
  ...sizeMessages.en,
  ...errorMessages.en,
  ...scanMessages.en,
  ...reviewListMessages.en,
  ...sectionMessages.en,
  ...sectionPlanMessages.en,
  ...sectionConfirmMessages.en,
  ...cleanupMessages.en,
  ...cleanupDoneMessages.en,
  ...cleanupReadingMessages.en,
  ...waitingSheetMessages.en,
  ...activityMessages.en,
  ...activityLogMessages.en,
  ...documentsMessages.en,
  ...documentsIssuerMessages.en,
  ...documentsDetailsMessages.en,
  ...documentsOtherMessages.en,
  ...documentsStatesMessages.en,
  ...overviewMessages.en,
  ...overviewPlanMessages.en,
  ...overviewGlanceMessages.en,
  ...whatsNewMessages.en,
  ...overviewMailboxMessages.en,
  ...explainMessages.en,
  ...menuMessages.en,
  ...modelsMessages.en,
  ...aiModelMessages.en,
  "shell.loading": entry("Starting…", []),
  "tray.open": entry("Open Pochimail", []),
  "tray.quit": entry("Quit Pochimail", []),
  "welcome.headline": entry("Hi, I’m Pochi.", []),
  "welcome.description": entry(
    "I tidy the email accounts you already have, right here on this {device}. Connect one to start; add more any time.",
    ["device"],
  ),
  "onboarding.progress": entry("Step {current} of {total}", ["current", "total"]),
  "onboarding.next.title": entry("What comes next", []),
  "onboarding.next.connect": entry("Connect an account", []),
  "onboarding.next.connect.detail": entry("On Google’s own page", []),
  "onboarding.next.question": entry("One question", []),
  "onboarding.next.question.detail": entry("What should I help with? Change it any time", []),
  "onboarding.next.read": entry("I read your mailbox", []),
  "onboarding.next.read.detail": entry("Your plan appears on Overview", []),
  ...connectMessages.en,
  ...storageMessages.en,
  "setup.title": entry("Set up", []),
  "setup.connected": entry("Connected.", []),
  "setup.ready": entry("{address} is ready. What should I help with?", ["address"]),
  "setup.capabilities.heading": entry("What should I help with?", []),
  "setup.capability.catch-what-matters.title": entry("Catch what matters", []),
  "setup.capability.catch-what-matters.description": entry(
    "Flag people waiting on you, deadlines and important senders.",
    [],
  ),
  "setup.capability.declutter.title": entry("Declutter", []),
  "setup.capability.declutter.description": entry(
    "Unsubscribe and archive what you don't need.",
    [],
  ),
  "setup.capability.organize.title": entry("Organize", []),
  "setup.capability.organize.description": entry(
    "Put email into clear types and topics, as labels.",
    [],
  ),
  "setup.capability.save-documents.title": entry("Save documents", []),
  "setup.capability.save-documents.description": entry(
    "Find attachments that matter and keep them in a folder.",
    [],
  ),
  "setup.capabilities.none": entry("Choose at least one thing for me to help with.", []),
  "setup.rules": entry(
    "Pick any; change it later in Settings. No autopilot to choose now: when I see a pattern, I suggest a rule; you accept it or not.",
    [],
  ),
  "setup.estimate": entry("You can use the app while I read.", []),
  "setup.settingsError": entry("I couldn't load your choices.", []),
  "setup.retry": entry("Try again", []),
  "setup.start": entry("Read my mailbox", []),
  "setup.error": entry("I couldn't start checking your email. Please try again.", []),
  "documents.title": entry("Documents", []),
  "activity.title": entry("Activity", []),
  "settings.title": entry("Settings", []),
  "settings.description": entry("Everything here stays on this computer", []),
  "settings.sections": entry("Sections", []),
  ...settingsMessages.en,
  ...pochimailNotificationMessages.en,
  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("Main navigation", []),
  "nav.cleanUp": entry("Clean up", []),
  "switcher.menu": entry("Account", []),
  "switcher.all": entry("All accounts", []),
  "switcher.allCount": entry("All accounts · {count, number}", ["count"]),
  "switcher.add": entry("Add an account…", []),
  "switcher.manage": entry("Manage accounts", []),
  "switcher.state.signedOut": entry("Signed out", []),
  "switcher.state.reading": entry("Reading · {count, number} so far", ["count"]),
  "switcher.state.readingStart": entry("Reading…", []),
  "switcher.state.ready": entry("Ready · {count, number} emails", ["count"]),
  "switcher.state.unread": entry("Not read yet", []),
  "nav.empty": entry("{name}, empty", ["name"]),
  "nav.topics": entry("Topics", []),
  "type.personal": entry("Personal", []),
  "type.transactional": entry("Transactional", []),
  "type.notification": entry("Alert emails", []),
  "type.newsletter": entry("Newsletters", []),
  "type.promotion": entry("Promotions", []),
  "devGallery.title": entry("Dev gallery", []),
  "devGallery.description": entry("States and motion previews for development.", []),
  "devGallery.dark": entry("Dark theme", []),
  "devGallery.reduceMotion": entry("Reduce motion", []),
  "devGallery.states": entry("States", []),
  "devGallery.motion": entry("Motion", []),
  "devGallery.data": entry("Data views", []),
  "storageBar.description": entry("{summary}: {items}", ["summary", "items"]),
  "storageBar.descriptionItem": entry("{size} {label}", ["size", "label"]),
  "storageBar.itemSeparator": entry(", ", []),
  "storageBar.legendItem": entry("{label} · {size}", ["label", "size"]),
  "state.signInCancelled.title": entry("Sign-in was cancelled", []),
  "state.signInCancelled.body": entry(
    "No problem. I didn’t get access to anything. You can try again whenever you’re ready.",
    [],
  ),
  "state.signInCancelled.retry": entry("Try again", []),
  "state.signInCancelled.other": entry("Choose another account", []),
  "state.offline.title": entry("You’re offline", []),
  "state.offline.body": entry(
    "Keep browsing as usual. I’ll sync again and apply what you approved as soon as you’re back.",
    [],
  ),
  "state.offline.dismiss": entry("Got it", []),
  "state.reconnect.title": entry("I lost access to your {provider} account", ["provider"]),
  "state.reconnect.body": entry(
    "{provider} asked you to sign in again. Your results and settings are safe.",
    ["provider"],
  ),
  "state.reconnect.action": entry("Reconnect", []),
  "state.reconnect.remove": entry("Remove account", []),
  "state.modelFailed.title": entry("The assistant model didn’t download", []),
  "state.modelFailed.body": entry(
    "I can still organize your email with simple rules while you retry. Results will be a bit less precise.",
    [],
  ),
  "state.modelFailed.retry": entry("Retry download", []),
  "state.modelFailed.rules": entry("Continue with rules", []),
  "state.rateLimit.title": entry("{provider} is slowing me down", ["provider"]),
  "state.rateLimit.body": entry(
    "Large mailboxes hit the limits of {provider}. I’ll continue automatically in {minutes, plural, one {# minute} other {# minutes}}.",
    ["provider", "minutes"],
  ),
  "state.rateLimit.dismiss": entry("Got it", []),
  "state.emptyActivity.title": entry("Nothing yet", []),
  "state.emptyActivity.body": entry(
    "When I archive, delete or unsubscribe for you, it shows up here with an Undo where one is possible.",
    [],
  ),
  "state.emptyCategory.title": entry("Nothing to clean here", []),
  "state.emptyCategory.body": entry(
    "This category is already tidy. I’ll let you know when that changes.",
    [],
  ),
  "state.emptyCategory.action": entry("Back to overview", []),
  "state.nothingToDo.title": entry("All caught up", []),
  "state.nothingToDo.body": entry(
    "Nothing needs you right now. I’ll tell you when that changes.",
    [],
  ),
  "state.nothingToDo.action": entry("Back to overview", []),
} as const;
export type MessageKey = keyof typeof messages;
export type MessageValues<K extends MessageKey> = {
  readonly [Param in (typeof messages)[K]["params"][number]]: string | number;
};

export type Catalog = {
  readonly [K in MessageKey]: {
    readonly text: string;
    readonly params: (typeof messages)[K]["params"];
  };
};
