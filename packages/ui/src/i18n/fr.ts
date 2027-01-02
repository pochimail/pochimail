import { activityLogMessages } from "./activity-log-messages.ts";
import { activityMessages } from "./activity-messages.ts";
import { activityWaitingMessages } from "./activity-waiting-messages.ts";
import { aiModelMessages } from "./ai-model-messages.ts";
import { cleanupDoneMessages } from "./cleanup-done-messages.ts";
import { cleanupMessages } from "./cleanup-messages.ts";
import { cleanupReadingMessages } from "./cleanup-reading-messages.ts";
import { connectMessages } from "./connect-messages.ts";
import { connectionsMessages } from "./connections-messages.ts";
import { connectionsPanelMessages } from "./connections-panel-messages.ts";
import { documentsListMessages } from "./documents-list-messages.ts";
import { documentsMessages } from "./documents-messages.ts";
import { documentsOtherMessages } from "./documents-other-messages.ts";
import { documentsStatesMessages } from "./documents-states-messages.ts";
import { errorMessages } from "./error-messages.ts";
import { menuMessages } from "./menu-messages.ts";
import { type Catalog, entry } from "./messages.ts";
import { modelsMessages } from "./models-messages.ts";
import { overviewAskMessages } from "./overview-ask-messages.ts";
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

export const fr = {
  ...sizeMessages.fr,
  ...errorMessages.fr,
  ...scanMessages.fr,
  ...reviewListMessages.fr,
  ...sectionMessages.fr,
  ...sectionPlanMessages.fr,
  ...sectionConfirmMessages.fr,
  ...cleanupMessages.fr,
  ...cleanupDoneMessages.fr,
  ...cleanupReadingMessages.fr,
  ...waitingSheetMessages.fr,
  ...activityMessages.fr,
  ...activityWaitingMessages.fr,
  ...activityLogMessages.fr,
  ...documentsMessages.fr,
  ...documentsListMessages.fr,
  ...documentsOtherMessages.fr,
  ...documentsStatesMessages.fr,
  ...overviewMessages.fr,
  ...overviewAskMessages.fr,
  ...overviewPlanMessages.fr,
  ...overviewGlanceMessages.fr,
  ...whatsNewMessages.fr,
  ...overviewMailboxMessages.fr,

  ...menuMessages.fr,
  ...modelsMessages.fr,
  ...aiModelMessages.fr,
  "shell.loading": entry("Démarrage…", []),

  "tray.open": entry("Ouvrir Pochimail", []),
  "tray.quit": entry("Quitter Pochimail", []),

  "welcome.headline": entry("Connectez vos e-mails", []),
  "welcome.description": entry(
    "Vos e-mails restent sur votre {device}. Je ne change rien sans votre accord.",
    ["device"],
  ),
  "welcome.reconnect": entry("Bon retour. Reconnectez votre compte.", []),
  "signIn.eachLaunch": entry("La connexion est demandée à chaque ouverture de Pochimail.", []),
  "onboarding.progress": entry("Étape {current} sur {total}", ["current", "total"]),

  ...connectMessages.fr,
  ...storageMessages.fr,
  "setup.title": entry("Configuration", []),
  "setup.connected": entry("Connecté.", []),
  "setup.useMeanwhile": entry("Vous pouvez utiliser l’application pendant que je lis.", []),
  "setup.start": entry("Lire mes e-mails", []),
  "setup.error": entry(
    "Je n’ai pas pu lancer l’analyse. Réessayez, ou quittez Pochimail puis rouvrez-le.",
    [],
  ),

  "documents.title": entry("Documents", []),

  "activity.title": entry("Activité", []),

  "settings.title": entry("Réglages", []),
  "settings.sections": entry("Sections", []),
  ...settingsMessages.fr,
  ...connectionsMessages.fr,
  ...connectionsPanelMessages.fr,
  ...pochimailNotificationMessages.fr,

  "app.demo": entry("Démo", []),
  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("Navigation principale", []),
  "nav.cleanUp": entry("Nettoyage", []),
  "switcher.menu": entry("Compte", []),
  "switcher.all": entry("Tous les comptes", []),
  "switcher.add": entry("Ajouter un compte…", []),
  "switcher.manage": entry("Gérer les comptes", []),
  "switcher.state.signedOut": entry("Déconnecté", []),
  "switcher.state.reading": entry("{count, plural, one {# e-mail lu} other {# e-mails lus}}", [
    "count",
  ]),
  "switcher.state.readingStart": entry("Lecture…", []),
  "switcher.state.ready": entry("{count, plural, one {# e-mail} other {# e-mails}}", ["count"]),
  "switcher.state.unread": entry("Pas encore lu", []),
  "nav.empty": entry("{name}, vide", ["name"]),
  "nav.topics": entry("Sujets", []),
  "type.personal": entry("Personnel", []),
  "type.transactional": entry("Transactionnel", []),
  "type.notification": entry("Alertes", []),
  "type.newsletter": entry("Lettres d’information", []),
  "type.promotion": entry("Promotions", []),

  "devGallery.title": entry("Galerie de développement", []),
  "devGallery.description": entry("Aperçus des états et des animations pour le développement.", []),
  "devGallery.dark": entry("Thème sombre", []),
  "devGallery.reduceMotion": entry("Réduire les animations", []),
  "devGallery.states": entry("États", []),
  "devGallery.motion": entry("Animations", []),
  "devGallery.data": entry("Vues de données", []),
  "action.close": entry("Fermer", []),
  "action.undo": entry("Annuler", []),
  "action.backToOverview": entry("Retour à la vue d’ensemble", []),
  "action.final": entry("Cette action est définitive.", []),
  "list.separator": entry(", ", []),
  "state.signInCancelled.title": entry("Connexion annulée", []),
  "state.signInCancelled.body": entry("Rien n’a été connecté.", []),
  "state.reconnect.title": entry("Reconnectez-vous à {provider}", ["provider"]),
  "state.reconnect.remove": entry("Retirer le compte", []),
  "state.unread.body": entry("Cela s’affichera dès que je pourrai lire vos e-mails.", []),
  "state.noAccount.title": entry("Aucun compte connecté", []),
  "state.noAccount.body": entry("Cette page se remplira une fois un compte connecté.", []),
  "state.emptyActivity.title": entry("Rien pour l’instant", []),
  "state.emptyActivity.body": entry("Vos changements s’afficheront ici.", []),
  "state.emptyCategory.title": entry("Rien à nettoyer ici", []),
} satisfies Catalog;
