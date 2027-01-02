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

export const ja = {
  ...sizeMessages.ja,
  ...errorMessages.ja,
  ...scanMessages.ja,
  ...reviewListMessages.ja,
  ...sectionMessages.ja,
  ...sectionPlanMessages.ja,
  ...sectionConfirmMessages.ja,
  ...cleanupMessages.ja,
  ...cleanupDoneMessages.ja,
  ...cleanupReadingMessages.ja,
  ...waitingSheetMessages.ja,
  ...activityMessages.ja,
  ...activityWaitingMessages.ja,
  ...activityLogMessages.ja,
  ...documentsMessages.ja,
  ...documentsListMessages.ja,
  ...documentsOtherMessages.ja,
  ...documentsStatesMessages.ja,
  ...overviewMessages.ja,
  ...overviewAskMessages.ja,
  ...overviewPlanMessages.ja,
  ...overviewGlanceMessages.ja,
  ...whatsNewMessages.ja,
  ...overviewMailboxMessages.ja,

  ...menuMessages.ja,
  ...modelsMessages.ja,
  ...aiModelMessages.ja,
  "shell.loading": entry("起動しています…", []),

  "tray.open": entry("Pochimailを開く", []),
  "tray.quit": entry("Pochimailを終了", []),

  "welcome.headline": entry("メールを接続", []),
  "welcome.description": entry(
    "メールはこの{device}の外に出ません。許可をもらうまで、何も変更しません。",
    ["device"],
  ),
  "welcome.reconnect": entry("おかえりなさい。アカウントをもう一度接続してください。", []),
  "signIn.eachLaunch": entry("Pochimailを開くたびにサインインします。", []),
  "onboarding.progress": entry("ステップ{current}／{total}", ["current", "total"]),

  ...connectMessages.ja,
  ...storageMessages.ja,
  "setup.title": entry("初期設定", []),
  "setup.connected": entry("接続しました。", []),
  "setup.useMeanwhile": entry("読んでいる間もアプリは使えます。", []),
  "setup.start": entry("メールボックスを読む", []),
  "setup.error": entry(
    "メールの確認を開始できませんでした。もう一度試すか、Pochimailを終了して開き直してください。",
    [],
  ),

  "documents.title": entry("書類", []),

  "activity.title": entry("アクティビティ", []),

  "settings.title": entry("設定", []),
  "settings.sections": entry("セクション", []),
  ...settingsMessages.ja,
  ...connectionsMessages.ja,
  ...connectionsPanelMessages.ja,
  ...pochimailNotificationMessages.ja,

  "app.demo": entry("デモ", []),
  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("メインナビゲーション", []),
  "nav.cleanUp": entry("整理", []),
  "switcher.menu": entry("アカウント", []),
  "switcher.all": entry("すべてのアカウント", []),
  "switcher.add": entry("アカウントを追加…", []),
  "switcher.manage": entry("アカウントを管理", []),
  "switcher.state.signedOut": entry("ログアウト中", []),
  "switcher.state.reading": entry("{count, number}件を読み込みました", ["count"]),
  "switcher.state.readingStart": entry("読み込み中…", []),
  "switcher.state.ready": entry("メール{count, number}件", ["count"]),
  "switcher.state.unread": entry("まだ読んでいません", []),
  "nav.empty": entry("{name}、空", ["name"]),
  "nav.topics": entry("トピック", []),
  "type.personal": entry("個人", []),
  "type.transactional": entry("取引", []),
  "type.notification": entry("通知メール", []),
  "type.newsletter": entry("ニュースレター", []),
  "type.promotion": entry("プロモーション", []),

  "devGallery.title": entry("開発ギャラリー", []),
  "devGallery.description": entry("開発用の状態とモーションのプレビューです。", []),
  "devGallery.dark": entry("ダークテーマ", []),
  "devGallery.reduceMotion": entry("モーションを減らす", []),
  "devGallery.states": entry("状態", []),
  "devGallery.motion": entry("モーション", []),
  "devGallery.data": entry("データビュー", []),
  "action.close": entry("閉じる", []),
  "action.undo": entry("元に戻す", []),
  "action.backToOverview": entry("概要に戻る", []),
  "action.final": entry("この操作は元に戻せません。", []),
  "list.separator": entry("、", []),
  "state.signInCancelled.title": entry("ログインがキャンセルされました", []),
  "state.signInCancelled.body": entry("何も接続されていません。", []),
  "state.reconnect.title": entry("{provider}を再接続してください", ["provider"]),
  "state.reconnect.remove": entry("アカウントを削除", []),
  "state.unread.body": entry("メールを読み込めるようになると、ここに表示されます。", []),
  "state.noAccount.title": entry("アカウントが接続されていません", []),
  "state.noAccount.body": entry("アカウントを接続すると、ここに表示されます。", []),
  "state.emptyActivity.title": entry("まだ何もありません", []),
  "state.emptyActivity.body": entry("変更した内容がここに表示されます。", []),
  "state.emptyCategory.title": entry("ここに整理するものはありません", []),
} satisfies Catalog;
