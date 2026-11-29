import { activityMessages } from "./activity-messages.ts";
import { aiModelMessages } from "./ai-model-messages.ts";
import { connectMessages } from "./connect-messages.ts";
import { documentsMessages } from "./documents-messages.ts";
import { errorMessages } from "./error-messages.ts";
import { explainMessages } from "./explain-messages.ts";
import { type Catalog, entry } from "./messages.ts";
import { modelsMessages } from "./models-messages.ts";
import { pochimailNotificationMessages } from "./pochimail-notification-messages.ts";
import { reviewListMessages } from "./review-list-messages.ts";
import { reviewMessages } from "./review-messages.ts";
import { scanMessages } from "./scan-messages.ts";
import { settingsMessages } from "./settings-messages.ts";
import { sizeMessages } from "./size-messages.ts";
import { storageMessages } from "./storage-messages.ts";
import { summaryMessages } from "./summary-messages.ts";
import { syncMessages } from "./sync-messages.ts";

/**
 * Japanese catalog. Polite です・ます register, natural product Japanese, no machine-literal
 * phrasing. "Pochimail" and "Pochi" stay untranslated. Typed against the English keys.
 */
export const ja = {
  "overview.title": entry("概要", []),
  "overview.privacy": entry("すべてこの端末の中に留まります。どこにも送信されません。", []),
  "overview.promise.device": entry("メールがこの{device}の外に出ることはありません。", ["device"]),
  "overview.email.count": entry("{count, plural, =0 {メールはありません} other {#件のメール}}", [
    "count",
  ]),
  ...sizeMessages.ja,
  "overview.figure.archived": entry("アーカイブしたメール", []),
  "overview.figure.saved": entry("保存した添付ファイル", []),
  "overview.figure.unsubscribed": entry("登録解除したニュースレター", []),
  "overview.review": entry("確認する", []),
  "overview.plan.title": entry("Pochiのプラン", []),
  "overview.plan.clear": entry("今、対応が必要なものはありません。変わったらお知らせします。", []),
  "overview.plan.waiting": entry(
    "{count, plural, other {#人}}があなたの返信を待っています。まずはこの方たちから。",
    ["count"],
  ),
  "overview.plan.deadlines": entry(
    "{count, plural, other {#件}}のメールに期限があります。過ぎる前に確認しましょう。",
    ["count"],
  ),
  "overview.plan.important": entry(
    "{count, plural, other {#件}}は、よく返信する相手からのメールです。",
    ["count"],
  ),
  "overview.plan.promotions": entry(
    "古い広告メール{count, plural, other {#件}}をゴミ箱に移せます。",
    ["count"],
  ),
  "overview.plan.alerts": entry("通知メール{count, plural, other {#件}}をアーカイブできます。", [
    "count",
  ]),
  "overview.plan.newsletters": entry(
    "配信を停止できるニュースレターが{count, plural, other {#件}}あります。",
    ["count"],
  ),
  "overview.see.waiting": entry("{count, plural, other {#人}}を見る", ["count"]),
  "overview.see.deadlines": entry("{count, plural, other {#件}}を見る", ["count"]),
  "overview.see.important": entry("{count, plural, other {#件}}を見る", ["count"]),
  "overview.see.promotions": entry("広告メール{count, plural, other {#件}}を見る", ["count"]),
  "overview.see.alerts": entry("通知メール{count, plural, other {#件}}を見る", ["count"]),
  "overview.see.newsletters": entry("ニュースレター{count, plural, other {#件}}を見る", ["count"]),
  "review.counts.title": entry("見つけたもの", []),
  "review.counts.toReview": entry("確認するもの", []),
  "review.counts.waiting": entry("返信を待っているもの", []),
  "review.counts.deadlines": entry("期限のあるもの", []),
  "review.counts.important": entry("大切な人からのもの", []),
  "review.cleanable.title": entry("整理できるもの", []),
  ...errorMessages.ja,
  ...scanMessages.ja,
  ...reviewMessages.ja,
  ...reviewListMessages.ja,
  ...activityMessages.ja,
  ...documentsMessages.ja,
  "review.loading": entry("確認する内容を読み込んでいます", []),
  "review.error.title": entry("確認する内容を読み込めませんでした。", []),
  "overview.viewSummary": entry("まとめを見る", []),
  "overview.catch.title": entry("対応が必要なもの", []),
  "overview.clean.title": entry("整理", []),
  "overview.accounts": entry("{count, plural, other {#件のアカウント}}", ["count"]),
  "overview.done.title": entry("実行したこと", []),
  "overview.waiting.title": entry("{count, plural, other {人があなたの返信を待っています}}", [
    "count",
  ]),
  "overview.waiting.detail": entry("いちばん古いものは{days, plural, other {#日}}待っています", [
    "days",
  ]),
  "overview.deadlines.title": entry("{count, plural, other {#件のメールに期限があります}}", [
    "count",
  ]),
  "overview.deadlines.detail": entry("メールの中で見つけた日付です", []),
  "overview.important.title": entry("{count, plural, other {#件が大切な人からのメールです}}", [
    "count",
  ]),
  "overview.important.detail": entry("よく返信する相手です", []),
  "overview.clean.headline": entry("件をゴミ箱に移動できます（全体で{total, number}件）", [
    "total",
  ]),
  "overview.clean.summary": entry("{total, number}件を確認済み", ["total"]),
  "overview.clean.keep": entry("残すもの", []),
  "overview.clean.free": entry("ゴミ箱に移せるもの", []),
  "overview.clean.never": entry(
    "承認するまで何も変わりません。重要そうなメールは選択されません。",
    [],
  ),
  "overview.rec.newsletters.sentence": entry("ニュースレターの配信を停止する", []),
  "overview.rec.newsletters.reason": entry("退会できる定期配信の送信元です", []),
  "overview.rec.promotions.sentence": entry("古い広告メールをゴミ箱に移す", []),
  "overview.rec.promotions.reason": entry("セールや宣伝", []),
  "overview.rec.notifications.sentence": entry("通知メールをアーカイブする", []),
  "overview.rec.notifications.reason": entry("自動送信で、個人からではありません", []),
  "overview.sorting": entry("この{device}の中だけでメールを確認しています。", ["device"]),
  "overview.pause": entry("一時停止", []),
  "overview.resume": entry("再開", []),
  "overview.nothingToCatch": entry("今、対応が必要なものはありません。", []),
  "overview.nothingToClean": entry("今、整理できるものはありません。", []),
  "overview.empty.title": entry("まだメールがありません", []),
  "overview.empty.description": entry(
    "GmailまたはOutlookを接続すると、整理できるニュースレターや広告メールを見つけます。",
    [],
  ),
  "overview.empty.action": entry("アカウントを接続する", []),
  "overview.syncing.title": entry("最初のメールを同期しています", []),
  "overview.syncing.description": entry(
    "この端末の中で最初のメールを読み込んでいます。整理できるものがまもなくここに表示されます。",
    [],
  ),
  "overview.worker.unavailable": entry("概要を読み込めませんでした。", []),
  "overview.retry": entry("もう一度試す", []),
  "overview.loading": entry("概要を読み込んでいます", []),
  ...summaryMessages.ja,

  ...explainMessages.ja,
  ...modelsMessages.ja,
  ...aiModelMessages.ja,
  ...syncMessages.ja,
  "shell.loading": entry("起動しています…", []),

  "tray.open": entry("Pochimailを開く", []),
  "tray.quit": entry("Pochimailを終了", []),

  "welcome.headline": entry("メールを整理して、大切なものを残しましょう。", []),
  "welcome.description": entry(
    "Pochimailは、今お使いのメールアカウントのためのプライベートなアシスタントです。対応が必要なメールを見つけ、不要なメールを片付け、書類を保存します。メールがこの{device}の外に出ることはありません。",
    ["device"],
  ),
  "welcome.cta": entry("始める", []),
  "welcome.openSource": entry("無料のオープンソース", []),
  "onboarding.progress": entry("ステップ{current}／{total}", ["current", "total"]),

  ...connectMessages.ja,
  ...storageMessages.ja,
  "setup.title": entry("設定", []),
  "setup.description": entry("Pochiにどのように手伝ってほしいか選んでください。", []),
  "setup.bubble": entry(
    "こんにちは、Pochiです。手伝ってほしいことと、どこまで任せるかを教えてください。設定でいつでも変更できます。",
    [],
  ),
  "setup.capabilities.heading": entry("何をお手伝いしましょうか？", []),
  "setup.capabilities.hint": entry("複数選べます", []),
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
  "setup.autonomy.heading": entry("どこまで任せますか？", []),
  "setup.autonomy.recommended": entry("おすすめ", []),
  "setup.autonomy.just-look.title": entry("見るだけ", []),
  "setup.autonomy.just-look.description": entry("内容をお見せしますが、何も変更しません。", []),
  "setup.autonomy.suggest.title": entry("提案する", []),
  "setup.autonomy.suggest.description": entry("私が準備し、各ステップはあなたが承認します。", []),
  "setup.autonomy.autopilot.title": entry("オートパイロット", []),
  "setup.autonomy.autopilot.description": entry("明らかなものは私が処理し、あとで報告します。", []),
  "setup.autonomy.autopilot.reminder": entry(
    "オートパイロットでは、{percent}％以上確実なときだけアーカイブや配信停止を行い、個人からのメールには一切触れません。すべて記録し、あとで報告します。配信停止を除き、元に戻せます。",
    ["percent"],
  ),
  "setup.invariants": entry(
    "どのモードでも、個人からのメールは確認なしに操作しません。すべての操作を記録し、配信停止を除いて元に戻せます。",
    [],
  ),
  "setup.capabilities.none": entry("お手伝いすることを1つ以上選んでください。", []),
  "setup.settingsError": entry("選択内容を読み込めませんでした。", []),
  "setup.retry": entry("もう一度試す", []),
  "setup.start": entry("メールの確認を始める", []),
  "setup.error": entry("メールの確認を開始できませんでした。もう一度お試しください。", []),

  "documents.title": entry("ドキュメント", []),

  "activity.title": entry("アクティビティ", []),

  "settings.title": entry("設定", []),
  "settings.description": entry("アカウント、通知、外観の設定です。", []),
  ...settingsMessages.ja,
  ...pochimailNotificationMessages.ja,

  "nav.brand": entry("Pochimail", []),
  "nav.label": entry("メインナビゲーション", []),
  "nav.catchUp": entry("確認する", []),
  "nav.cleanUp": entry("整理する", []),
  "nav.tools": entry("ツール", []),
  "switcher.menu": entry("アカウント", []),
  "switcher.all": entry("すべてのアカウント", []),
  "switcher.add": entry("別のアカウントを追加", []),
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
