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

  ...explainMessages.fr,
  ...menuMessages.fr,
  ...modelsMessages.fr,
  ...aiModelMessages.fr,
  "shell.loading": entry("Démarrage…", []),

  "tray.open": entry("Ouvrir Pochimail", []),
  "tray.quit": entry("Quitter Pochimail", []),

  "welcome.headline": entry("Bonjour, je suis Pochi.", []),
  "welcome.description": entry(
    "Je range vos comptes email ici, sur votre {device}. Connectez-en un pour commencer, d’autres plus tard.",
    ["device"],
  ),
  "onboarding.progress": entry("Étape {current} sur {total}", ["current", "total"]),
  "onboarding.next.title": entry("La suite", []),
  "onboarding.next.connect": entry("Connecter un compte", []),
  "onboarding.next.connect.detail": entry("Sur la page de Google", []),
  "onboarding.next.question": entry("Une question", []),
  "onboarding.next.question.detail": entry("Pour quoi vous aider ? Modifiable à tout moment", []),
  "onboarding.next.read": entry("Je lis votre boîte mail", []),
  "onboarding.next.read.detail": entry("Votre plan s’affiche dans Vue d’ensemble", []),

  ...connectMessages.fr,
  ...storageMessages.fr,
  "setup.title": entry("Configuration", []),
  "setup.connected": entry("Connecté.", []),
  "setup.ready": entry("{address} est prêt. Que dois-je faire pour vous ?", ["address"]),
  "setup.capabilities.heading": entry("Que dois-je faire pour vous ?", []),
  "setup.capability.catch-what-matters.title": entry("Repérer l'essentiel", []),
  "setup.capability.catch-what-matters.description": entry(
    "Signaler les personnes qui vous attendent, les échéances et les expéditeurs importants.",
    [],
  ),
  "setup.capability.declutter.title": entry("Désencombrer", []),
  "setup.capability.declutter.description": entry(
    "Vous désabonner et archiver ce dont vous n'avez pas besoin.",
    [],
  ),
  "setup.capability.organize.title": entry("Organiser", []),
  "setup.capability.organize.description": entry(
    "Classer vos emails en catégories et sujets clairs, sous forme de libellés.",
    [],
  ),
  "setup.capability.save-documents.title": entry("Enregistrer les documents", []),
  "setup.capability.save-documents.description": entry(
    "Repérer les pièces jointes importantes et les ranger dans un dossier.",
    [],
  ),
  "setup.capabilities.none": entry(
    "Choisissez au moins une chose pour laquelle je peux vous aider.",
    [],
  ),
  "setup.rules": entry(
    "Plusieurs choix possibles ; modifiable plus tard dans les réglages. Pas de pilote automatique à choisir maintenant : quand je repère une habitude, je vous propose une règle ; vous l’acceptez ou non.",
    [],
  ),
  "setup.estimate": entry("Vous pouvez utiliser l’app pendant que je lis.", []),
  "setup.settingsError": entry("Je n'ai pas pu charger vos choix.", []),
  "setup.retry": entry("Réessayer", []),
  "setup.start": entry("Lire ma boîte mail", []),
  "setup.error": entry("Je n'ai pas pu lancer la vérification. Veuillez réessayer.", []),

  "documents.title": entry("Documents", []),

  "activity.title": entry("Activité", []),

  "settings.title": entry("Réglages", []),
  "settings.description": entry("Tout ici reste sur cet ordinateur", []),
  "settings.sections": entry("Sections", []),
  ...settingsMessages.fr,
  ...pochimailNotificationMessages.fr,

  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("Navigation principale", []),
  "nav.cleanUp": entry("Nettoyer", []),
  "switcher.menu": entry("Compte", []),
  "switcher.all": entry("Tous les comptes", []),
  "switcher.allCount": entry("Tous les comptes · {count, number}", ["count"]),
  "switcher.add": entry("Ajouter un compte…", []),
  "switcher.manage": entry("Gérer les comptes", []),
  "switcher.state.signedOut": entry("Déconnecté", []),
  "switcher.state.reading": entry("Lecture · {count, number} pour l’instant", ["count"]),
  "switcher.state.readingStart": entry("Lecture…", []),
  "switcher.state.ready": entry("Prêt · {count, number} emails", ["count"]),
  "switcher.state.unread": entry("Pas encore lu", []),
  "nav.empty": entry("{name}, vide", ["name"]),
  "nav.topics": entry("Sujets", []),
  "type.personal": entry("Personnel", []),
  "type.transactional": entry("Transactionnel", []),
  "type.notification": entry("Emails d’alerte", []),
  "type.newsletter": entry("Infolettres", []),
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
  "storageBar.itemSeparator": entry(", ", []),
  "storageBar.legendItem": entry("{label} · {size}", ["label", "size"]),
  "state.signInCancelled.title": entry("Connexion annulée", []),
  "state.signInCancelled.body": entry(
    "Pas de souci. Je n’ai eu accès à rien. Vous pouvez réessayer quand vous voulez.",
    [],
  ),
  "state.signInCancelled.retry": entry("Réessayer", []),
  "state.signInCancelled.other": entry("Choisir un autre compte", []),
  "state.offline.title": entry("Vous êtes hors ligne", []),
  "state.offline.body": entry(
    "Continuez comme d’habitude. Je me synchroniserai de nouveau et j’appliquerai ce que vous avez approuvé dès votre retour en ligne.",
    [],
  ),
  "state.offline.dismiss": entry("Compris", []),
  "state.reconnect.title": entry("J’ai perdu l’accès à votre compte {provider}", ["provider"]),
  "state.reconnect.body": entry(
    "{provider} vous demande de vous reconnecter. Vos résultats et vos réglages sont en sécurité.",
    ["provider"],
  ),
  "state.reconnect.action": entry("Reconnecter", []),
  "state.reconnect.remove": entry("Supprimer le compte", []),
  "state.modelFailed.title": entry("Le modèle de l’assistant n’a pas été téléchargé", []),
  "state.modelFailed.body": entry(
    "Je peux continuer à organiser vos emails avec des règles simples pendant que vous réessayez. Les résultats seront un peu moins précis.",
    [],
  ),
  "state.modelFailed.retry": entry("Réessayer le téléchargement", []),
  "state.modelFailed.rules": entry("Continuer avec les règles", []),
  "state.rateLimit.title": entry("{provider} me ralentit", ["provider"]),
  "state.rateLimit.body": entry(
    "Les grandes boîtes de réception atteignent les limites de {provider}. Je reprendrai automatiquement dans {minutes, plural, one {# minute} other {# minutes}}.",
    ["provider", "minutes"],
  ),
  "state.rateLimit.dismiss": entry("Compris", []),
  "state.emptyActivity.title": entry("Rien pour l’instant", []),
  "state.emptyActivity.body": entry(
    "Quand j’archive, je supprime ou je me désabonne pour vous, l’action apparaît ici avec un Annuler lorsque c’est possible.",
    [],
  ),
  "state.emptyCategory.title": entry("Rien à nettoyer ici", []),
  "state.emptyCategory.body": entry(
    "Cette catégorie est déjà en ordre. Je vous préviendrai si cela change.",
    [],
  ),
  "state.emptyCategory.action": entry("Retour à la vue d’ensemble", []),
  "state.nothingToDo.title": entry("Tout est à jour", []),
  "state.nothingToDo.body": entry(
    "Rien ne demande votre attention. Je vous préviendrai si cela change.",
    [],
  ),
  "state.nothingToDo.action": entry("Retour à la vue d’ensemble", []),
} satisfies Catalog;
