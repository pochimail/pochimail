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
import { menuMessages } from "./menu-messages.ts";
import { type Catalog, entry } from "./messages.ts";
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
  ...activityLogMessages.fr,
  ...documentsMessages.fr,
  ...documentsIssuerMessages.fr,
  ...documentsDetailsMessages.fr,
  ...documentsOtherMessages.fr,
  ...documentsStatesMessages.fr,
  ...overviewMessages.fr,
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

  "welcome.headline": entry("Bonjour, je suis Pochi.", []),
  "welcome.description": entry("Connectez un compte pour commencer.", []),
  "onboarding.progress": entry("Étape {current} sur {total}", ["current", "total"]),
  "onboarding.next.title": entry("La suite", []),
  "onboarding.next.connect": entry("Connecter un compte", []),
  "onboarding.next.question": entry("Une question", []),
  "onboarding.next.read": entry("Je lis vos e-mails", []),

  ...connectMessages.fr,
  ...storageMessages.fr,
  "setup.title": entry("Configuration", []),
  "setup.connected": entry("Connecté.", []),
  "setup.capabilities.heading": entry("Que dois-je faire pour vous ?", []),
  "setup.capability.catch-what-matters.title": entry("Repérer l’essentiel", []),
  "setup.capability.catch-what-matters.description": entry(
    "Personnes qui vous attendent et échéances",
    [],
  ),
  "setup.capability.declutter.title": entry("Faire le tri", []),
  "setup.capability.declutter.description": entry("Se désabonner et archiver", []),
  "setup.capability.organize.title": entry("Organiser", []),
  "setup.capability.organize.description": entry("Libellés par type et sujet", []),
  "setup.capability.save-documents.title": entry("Enregistrer les documents", []),
  "setup.capability.save-documents.description": entry(
    "Pièces jointes rangées dans un dossier",
    [],
  ),
  "setup.capabilities.none": entry("Choisissez au moins une tâche à me confier.", []),
  "setup.settingsError": entry("Je n’ai pas pu charger vos choix.", []),
  "setup.retry": entry("Réessayer", []),
  "setup.start": entry("Lire mes e-mails", []),
  "setup.error": entry("Je n’ai pas pu lancer l’analyse. Veuillez réessayer.", []),

  "documents.title": entry("Documents", []),

  "activity.title": entry("Activité", []),

  "settings.title": entry("Réglages", []),
  "settings.sections": entry("Sections", []),
  ...settingsMessages.fr,
  ...pochimailNotificationMessages.fr,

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
  "storageBar.description": entry("{summary} : {items}", ["summary", "items"]),
  "storageBar.descriptionItem": entry("{size} {label}", ["size", "label"]),
  "list.separator": entry(", ", []),
  "storageBar.legendItem": entry("{label}, {size}", ["label", "size"]),
  "state.signInCancelled.title": entry("Connexion annulée", []),
  "state.signInCancelled.body": entry("Rien n’a été connecté.", []),
  "state.signInCancelled.retry": entry("Réessayer", []),
  "state.signInCancelled.other": entry("Choisir un autre compte", []),
  "state.offline.title": entry("Vous êtes hors ligne", []),
  "state.offline.body": entry(
    "Les changements approuvés seront appliqués au retour de la connexion.",
    [],
  ),
  "state.offline.dismiss": entry("Compris", []),
  "state.reconnect.title": entry("Reconnectez-vous à {provider}", ["provider"]),
  "state.reconnect.action": entry("Se reconnecter", []),
  "state.reconnect.remove": entry("Retirer le compte", []),
  "state.modelFailed.title": entry("Le modèle de l’assistant n’a pas été téléchargé", []),
  "state.modelFailed.body": entry("Des règles simples sont utilisées pour l’instant.", []),
  "state.modelFailed.retry": entry("Réessayer le téléchargement", []),
  "state.modelFailed.rules": entry("Continuer avec les règles", []),
  "state.rateLimit.title": entry("{provider} limite mon rythme", ["provider"]),
  "state.rateLimit.body": entry(
    "Reprise dans {minutes, plural, one {# minute} other {# minutes}}.",
    ["minutes"],
  ),
  "state.rateLimit.dismiss": entry("Compris", []),
  "state.emptyActivity.title": entry("Rien pour l’instant", []),
  "state.emptyActivity.body": entry("Vos changements s’afficheront ici.", []),
  "state.emptyCategory.title": entry("Rien à nettoyer ici", []),
  "state.emptyCategory.action": entry("Retour à la vue d’ensemble", []),
  "state.nothingToDo.title": entry("Tout est à jour", []),
  "state.nothingToDo.action": entry("Retour à la vue d’ensemble", []),
} satisfies Catalog;
