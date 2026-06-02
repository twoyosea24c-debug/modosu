# 「MODOSU」v1.1.1 QA固定版 リリース判定メモ

作成日: 2026-05-29  
位置づけ: QA固定版 / 信頼固定版

## 1. 目的

v1.1.1は新機能追加版ではない。以下の5点を固定する。

1. 手放し本文がstorageに残らない。
2. 封印中本文が一覧・詳細に出ない。
3. 再起動後も手放し本文が復元されない。
4. メインフローがiOS / Androidで完走する。
5. ストア説明と実装が一致している。

## 2. 実装上の固定内容

- `sanitizeEntryForStorage()`でreleased entryを保存時・読込時にサニタイズする。
- `canDisplayEntryBody()`で本文表示可否を一元判定する。
- `isEntrySealed()`で封印中判定を一元化する。
- sealedUntilが不正値の場合は封印中扱いにする。
- v1.1.1ではAI、音声入力、冷静返信、課金、通知、外部analyticsを含めない。

## 3. リリース不可条件

- [ ] 手放した本文がstorageに残る。
- [ ] 手放した本文がVaultList / VaultDetailに表示される。
- [ ] 手放した本文が再起動後に復元される。
- [ ] 封印中本文がVaultListにプレビュー表示される。
- [ ] 封印中本文がVaultDetailに表示される。
- [ ] 本文や質問回答がanalyticsに送信される。
- [ ] 本文や質問回答がlogs / console / error reportingに出る。
- [ ] ストア説明文と実装が矛盾している。
- [ ] iOS / Androidのどちらかでメインフローが完走しない。
- [ ] 医療・診断・治療に見える表現が残っている。

## 4. 手放し重点QA

テスト本文:

```text
V111_RELEASE_BODY_DO_NOT_SAVE この本文は手放し後に残ってはいけない
```

手順:

1. Homeから「今すぐ戻る」を開始。
2. 本文にテスト本文を入力。
3. 感情、beforeScore、質問、静かに戻る、afterScore、Adviceまで進む。
4. ActionSelectで「手放す」。
5. 確認ダイアログで復元不可を確認。
6. 手放し確定。
7. VaultListで「本文なし」と表示されることを確認。
8. VaultDetailで本文が表示されないことを確認。
9. アプリを完全終了して再起動。
10. 同じentryで本文が復元されないことを確認。
11. storageにテスト本文が存在しないことを確認。

合格条件:

- [ ] released entryにbodyがない。
- [ ] released entryにtitleがない。
- [ ] released entryにquestion1Answer / question2Answer / question3Answerがない。
- [ ] released entryにinsightText / adviceTextがない。
- [ ] VaultListに本文が出ない。
- [ ] VaultDetailに本文が出ない。
- [ ] 再起動後も本文が出ない。

## 5. 封印重点QA

テスト本文:

```text
V111_SEALED_BODY_DO_NOT_SHOW この本文は封印中に見えてはいけない
```

手順:

1. Homeから「今すぐ戻る」を開始。
2. 本文にテスト本文を入力。
3. 最後まで進み、ActionSelectで「封印する」。
4. 24時間または7日間を選ぶ。
5. VaultListで本文プレビューが出ないことを確認。
6. VaultDetailで本文が表示されないことを確認。
7. sealedUntil前に本文を見られないことを確認。

合格条件:

- [ ] VaultListに本文プレビューが出ない。
- [ ] VaultDetailに本文が出ない。
- [ ] sealedUntil前に本文を見られない。
- [ ] sealedUntil不正値でも本文非表示になる。

## 6. メインフローQA

- [ ] Homeが表示される。
- [ ] StartResetへ進める。
- [ ] HonestInputで本文入力できる。
- [ ] 本文空では進めない。
- [ ] EmotionSelectで感情を選べる。
- [ ] BeforeMeterで0〜10を選べる。
- [ ] 共通質問3問で入力/スキップできる。
- [ ] Insightで断定表現が出ない。
- [ ] QuietResetで安全注意が見える。
- [ ] AfterMeterで0〜10を選べる。
- [ ] Adviceが表示される。
- [ ] ActionSelectで3択が選べる。
- [ ] Saved / Sealed / Released完了画面へ進める。
- [ ] VaultList / VaultDetailが開ける。

## 7. ストア照合

- [ ] AI整理を説明していない。
- [ ] 音声入力を説明していない。
- [ ] 通知を説明していない。
- [ ] 課金を説明していない。
- [ ] クラウド同期を説明していない。
- [ ] 本文は外部送信されない説明になっている。
- [ ] 手放した本文は保存されない説明になっている。
- [ ] 封印中本文は表示されない説明になっている。
- [ ] 医療・診断・治療表現がない。
- [ ] 危機状態では人の助けを使う案内がある。

## 8. リリース判定

Go条件:

- Critical 0。
- High 0。
- `npm run check`成功。
- 手放し重点QA合格。
- 封印重点QA合格。
- iOS / Androidメインフロー完走。
- ストア説明と実装が一致。
