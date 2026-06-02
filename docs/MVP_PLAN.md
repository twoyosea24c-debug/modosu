# MODOSU MVP 設計

## 体験の優先順位

1. 感情が強くなったら「今すぐ戻る」を押す
2. 誰にも送らない本音を書く
3. 最初の感情と強さを自分で選ぶ
4. 共通質問3問で、断定されずに気持ちを見直す
5. 目・姿勢・呼吸で体から静かに戻る
6. 終了時の強さを選び、変化を確認する
7. ルールベースの戻るアドバイスを受け取る
8. 本音を金庫にしまう、封印する、手放すから選ぶ

## 画面設計

- HomeScreen: 今日のひと息、主要導線、本音金庫、設定
- StartResetScreen: 30秒止まる導入
- HonestInputScreen: 宛先任意、本文、外部送信なしの明示、安全導線
- EmotionSelectScreen: 最初の感情を入口として選ぶ
- BeforeMeterScreen: beforeScore
- CommonQuestion1Screen: 一番引っかかっている部分
- CommonQuestion2Screen: 本当はどうしてほしかったか
- CommonQuestion3Screen: 今すぐしなくてもよさそうなこと
- InsightScreen: テンプレートで断定しない気づき
- QuietResetScreen: 30秒、1分、3分。目を閉じる、姿勢、呼吸、安全注意
- AfterMeterScreen: afterScore と scoreChange
- AdviceScreen: scoreChange と afterScore によるルールベース助言
- ActionSelectScreen: 金庫、封印、手放す
- SavedCompleteScreen: 保存完了
- SealedCompleteScreen: 封印期間選択と完了
- ReleasedCompleteScreen: 本文削除、任意メタ保存
- VaultListScreen: 作成日時、感情、スコア変化、状態
- VaultDetailScreen: 保存本文または封印中メッセージ
- SettingsScreen: パスコード、生体認証、メタ保存
- PasscodeScreen: 起動時ロック解除

## データ設計

ローカル SQLite に `entries` を保存する。パスコード、設定は SecureStore に保存する。

`body` は手放し時に保存しない。封印中は DB に本文が残っていても詳細画面で表示しない。`sealedUntil` が未来、または無期限なら開けない。

## 実装方針

- MVPでは AI、音声、クラウド同期なし
- React Navigation の Native Stack で全画面を接続
- 画面間の作成中データは React Context に保持
- 最終アクション時に SQLite へ保存
- アドバイスは `beforeScore - afterScore` のルールで生成
- LocalAuthentication が利用可能なら生体認証、失敗時はパスコード
- アプリ状態が background/inactive の間は BlurView で画面を隠す
