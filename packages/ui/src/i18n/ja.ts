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
  ...activityLogMessages.ja,
  ...documentsMessages.ja,
  ...documentsIssuerMessages.ja,
  ...documentsDetailsMessages.ja,
  ...documentsOtherMessages.ja,
  ...documentsStatesMessages.ja,
  ...overviewMessages.ja,
  ...overviewPlanMessages.ja,
  ...overviewGlanceMessages.ja,
  ...whatsNewMessages.ja,
  ...overviewMailboxMessages.ja,

  ...explainMessages.ja,
  ...menuMessages.ja,
  ...modelsMessages.ja,
  ...aiModelMessages.ja,
  "shell.loading": entry("起動しています…", []),

  "tray.open": entry("Pochimailを開く", []),
  "tray.quit": entry("Pochimailを終了", []),

  "welcome.headline": entry("こんにちは、Pochiです。", []),
  "welcome.description": entry(
    "お使いのメールを、この{device}の中で整理します。まず1つ接続しましょう。あとから追加もできます。",
    ["device"],
  ),
  "onboarding.progress": entry("ステップ{current}／{total}", ["current", "total"]),
  "onboarding.next.title": entry("このあと", []),
  "onboarding.next.connect": entry("アカウントを接続", []),
  "onboarding.next.connect.detail": entry("Google のページで", []),
  "onboarding.next.question": entry("質問はひとつ", []),
  "onboarding.next.question.detail": entry("何を手伝うか。いつでも変更できます", []),
  "onboarding.next.read": entry("メールボックスを読みます", []),
  "onboarding.next.read.detail": entry("プランが「概要」に表示されます", []),

  ...connectMessages.ja,
  ...storageMessages.ja,
  "setup.title": entry("設定", []),
  "setup.connected": entry("接続しました。", []),
  "setup.ready": entry("{address} の準備ができました。何をお手伝いしましょうか？", ["address"]),
  "setup.capabilities.heading": entry("何をお手伝いしましょうか？", []),
  "setup.capability.catch-what-matters.title": entry("大事なメールを見つける", []),
  "setup.capability.catch-what-matters.description": entry(
    "返信を待っている人、期限、重要な送信者をお知らせします。",
    [],
  ),
  "setup.capability.declutter.title": entry("整理して減らす", []),
  "setup.capability.declutter.description": entry(
    "不要なメールの配信停止とアーカイブを行います。",
    [],
  ),
  "setup.capability.organize.title": entry("分類する", []),
  "setup.capability.organize.description": entry(
    "メールをカテゴリやトピックに分けて、ラベルとして付けます。",
    [],
  ),
  "setup.capability.save-documents.title": entry("書類を保存する", []),
  "setup.capability.save-documents.description": entry(
    "大切な添付ファイルを見つけて、フォルダーに保存します。",
    [],
  ),
  "setup.capabilities.none": entry("お手伝いすることを1つ以上選んでください。", []),
  "setup.rules": entry(
    "複数選べます。あとから設定で変更できます。いま自動操縦を選ぶ必要はありません。パターンに気づいたらルールを提案します。使うかどうかはあなたが決めます。",
    [],
  ),
  "setup.estimate": entry("読み込み中もアプリを使えます。", []),
  "setup.settingsError": entry("選択内容を読み込めませんでした。", []),
  "setup.retry": entry("もう一度試す", []),
  "setup.start": entry("メールボックスを読む", []),
  "setup.error": entry("メールの確認を開始できませんでした。もう一度お試しください。", []),

  "documents.title": entry("ドキュメント", []),

  "activity.title": entry("アクティビティ", []),

  "settings.title": entry("設定", []),
  "settings.description": entry("ここにあるものはすべてこのコンピューターに残ります", []),
  "settings.sections": entry("セクション", []),
  ...settingsMessages.ja,
  ...pochimailNotificationMessages.ja,

  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("メインナビゲーション", []),
  "nav.cleanUp": entry("整理する", []),
  "switcher.menu": entry("アカウント", []),
  "switcher.all": entry("すべてのアカウント", []),
  "switcher.allCount": entry("すべてのアカウント · {count, number}", ["count"]),
  "switcher.add": entry("アカウントを追加…", []),
  "switcher.manage": entry("アカウントを管理", []),
  "switcher.state.signedOut": entry("サインアウト済み", []),
  "switcher.state.reading": entry("読み込み中 · これまで{count, number}通", ["count"]),
  "switcher.state.readingStart": entry("読み込み中…", []),
  "switcher.state.ready": entry("準備完了 · {count, number}通", ["count"]),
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
  "storageBar.description": entry("{summary}：{items}", ["summary", "items"]),
  "storageBar.descriptionItem": entry("{label} {size}", ["size", "label"]),
  "storageBar.itemSeparator": entry("、", []),
  "storageBar.legendItem": entry("{label} · {size}", ["label", "size"]),
  "state.signInCancelled.title": entry("サインインをキャンセルしました", []),
  "state.signInCancelled.body": entry(
    "大丈夫です。どのアカウントにもアクセスしていません。準備ができたら、いつでもやり直せます。",
    [],
  ),
  "state.signInCancelled.retry": entry("もう一度試す", []),
  "state.signInCancelled.other": entry("別のアカウントを選ぶ", []),
  "state.offline.title": entry("オフラインです", []),
  "state.offline.body": entry(
    "いつも通りお使いください。オンラインに戻ったら、すぐに同期して承認済みの内容を反映します。",
    [],
  ),
  "state.offline.dismiss": entry("OK", []),
  "state.reconnect.title": entry("{provider}アカウントにアクセスできなくなりました", ["provider"]),
  "state.reconnect.body": entry(
    "{provider}から再度サインインを求められています。整理の状況と設定は安全です。",
    ["provider"],
  ),
  "state.reconnect.action": entry("再接続", []),
  "state.reconnect.remove": entry("アカウントを削除", []),
  "state.modelFailed.title": entry("アシスタントのモデルをダウンロードできませんでした", []),
  "state.modelFailed.body": entry(
    "再試行する間も、簡単なルールで整理を続けられます。結果の精度は少し下がります。",
    [],
  ),
  "state.modelFailed.retry": entry("ダウンロードを再試行", []),
  "state.modelFailed.rules": entry("ルールで続ける", []),
  "state.rateLimit.title": entry("{provider}の制限で処理が遅くなっています", ["provider"]),
  "state.rateLimit.body": entry(
    "大きなメールボックスは{provider}の制限に達します。{minutes, plural, other {#分}}後に自動で再開します。",
    ["provider", "minutes"],
  ),
  "state.rateLimit.dismiss": entry("OK", []),
  "state.emptyActivity.title": entry("まだ何もありません", []),
  "state.emptyActivity.body": entry(
    "アーカイブ、削除、登録解除をしたときに、取り消せる場合は「元に戻す」と一緒にここに表示されます。",
    [],
  ),
  "state.emptyCategory.title": entry("ここに整理するものはありません", []),
  "state.emptyCategory.body": entry(
    "このカテゴリはすでにきれいです。変わったらお知らせします。",
    [],
  ),
  "state.emptyCategory.action": entry("概要に戻る", []),
  "state.nothingToDo.title": entry("確認が必要なものはありません", []),
  "state.nothingToDo.body": entry(
    "すべて整理済みで、返信を待っている人もいません。変わったらお知らせします。",
    [],
  ),
  "state.nothingToDo.action": entry("概要に戻る", []),
} satisfies Catalog;
