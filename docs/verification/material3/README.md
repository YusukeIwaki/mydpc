# Material 3 版の画面と動作確認

2026 年 12 月 13 日、Android 16（API 36、AOSP、ARM64）の一時 AVD で検証しました。配色はエミュレーターの壁紙とテーマ設定によって変わります。

| 未登録 | 登録済み | メッセージをオン |
| --- | --- | --- |
| ![未登録でスイッチが無効な画面](unregistered.png) | ![登録済みで両方の値が true](../../images/owner.png) | ![ダークテーマで表示中のメッセージ](../../images/avdowner.png) |

## 確認したこと

- 通常インストール直後は、管理状態の判定が両方とも false でした。「ロック画面のメッセージ」は無効です。右上の情報アイコンを押すと、[Android のバージョンとパッケージ名](about.png)を確認できます。
- フォントサイズを 150% にして、最後の通知と説明文までスクロールできました。管理モードと登録後の確認を検査する [ProvisioningTest](https://github.com/YusukeIwaki/mydpc/blob/e43f12c885b95845f559035897fc9a15a7fb52b7/android/app/src/androidTest/java/dev/mydpc/ProvisioningTest.kt) は 4 件とも成功しました。
- 登録後、ユーザー 0 の Device Owner が `dev.mydpc/.AdminReceiver` になりました。[端末ログ](logcat.txt)で登録後の確認が成功し、通常のホームに戻ることも確認しました。
- ライトテーマで「ロック画面のメッセージ」をオンにしてから、ダークテーマに切り替えました。スイッチと表示中の文言が維持されました。オフに戻した後、再度ライトテーマにして解除を確認しました。

## 実装と仕様

画面は [Compose Material 3 の安定版 1.5.0](https://developer.android.com/jetpack/androidx/releases/compose-material3) で実装しました。[共通テーマ](https://github.com/YusukeIwaki/mydpc/blob/e43f12c885b95845f559035897fc9a15a7fb52b7/android/ui/src/main/java/dev/mydpc/ui/MyDpcTheme.kt)で [Material 3 のダイナミックカラー](https://developer.android.com/develop/ui/compose/designsystems/material3)を使っています。

管理状態を [Card](https://m3.material.io/components/cards/guidelines) にまとめ、記録は [List](https://m3.material.io/components/lists/guidelines) にセットアップの手順に沿って並べました。ロック画面の設定は切り替えた時点で反映されるため、[Switch](https://m3.material.io/components/switch/guidelines) を使います。
