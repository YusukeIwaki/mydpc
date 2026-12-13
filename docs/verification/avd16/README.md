# Android 16 で QR から Device Owner になるまで

2026 年 12 月 13 日に Android 16（API 36、AOSP default、ARM64 rev.2、userdebug）の新規 AVD 2 台で確認しました。Google Play と Google Setup Wizard は含まれていません。検証用の初期設定アプリが QR を読んだ後、OS 標準の ManagedProvisioning が MyDPC を取得して登録しました。MyDPC に対して `adb install` や `dpm set-device-owner` は使っていません。

[再現手順](../../../README.md) · [処理の流れと AOSP の該当箇所](https://yusukeiwaki.github.io/mydpc/#avd) · [初期設定アプリ](../../../android/avd-setup/src/main/java/dev/mydpc/avdlab/SetupActivity.kt)

## 1 台目で確認した画面

初期設定の入口を組み込んだ後、仮想カメラの QR を読み、[管理への同意](../../images/avdconsent.png)から[通常のホーム](home.png)まで進みました。[MyDPC の画面](owner.png)で、Device Owner と有効な端末管理者の判定がいずれも true になりました。

## 2 台目で起動スクリプトから再現した結果

`cd server && bun run avd` で初期設定アプリと専用の HTTPS サーバーを起動しました。以下は [logcat の抜粋](logcat.txt)に沿った時系列です。端末の時刻は日本時間、[Bun のリクエスト時刻](server.txt)は UTC です。URL とポートはこの回だけの値です。

| 日本時間 | 操作と観測結果 |
| --- | --- |
| 10:40:38 | 標準の SdkSetup が起動し、設定済みと記録しました。検証スクリプトで設定値を戻し、テスト用 API で内部状態を同期しました。[記録](server.txt)の before=4 と after=0 は、登録の前提条件が「初期設定済み」から「開始できる」に変わったことを表します。 |
| 10:42:03 | 「ようこそ」を 6 回タップした後に QR を読み、OS の PreProvisioningActivityViaTrustedApp に処理が移りました。 |
| 10:42:15〜27 | Next の後、Bun が APK を返しました。OS が APK 全体の SHA-256 を照合してインストールし、MyDPC が管理モードを返しました。[同意前の端末](before.txt)では、インストール済み APK と配信元のハッシュが一致し、所有者はまだいません。 |
| 10:43:05 | Accept & continue の後、ProvisionFullyManagedDeviceTask が動き、管理者が有効になりました。 |
| 10:43:25〜33 | [管理範囲の説明](privacy.png)で Next を押した後、初期設定アプリに結果 123 が返りました。完了処理で MyDPC が COMPLIANCE ok=true を記録し、初期設定アプリが RESULT_OK（−1）を受け取りました。 |
| 10:43:39 | [最終状態](result.txt)でユーザー 0 の Device Owner が dev.mydpc/.AdminReceiver になりました。続く 2 行は順に device_provisioned と user_setup_complete です。どちらも 1 で、最前面は QuickstepLauncher です。 |

検証用の初期設定アプリは NetworkInterceptService を実装していません。接続失敗後、[AOSP の該当分岐](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/common/StartDpcInsideSuwServiceConnection.java#129)に従って DPC が起動しました。検証した MyDPC は登録後の確認にネットワーク通信を必要としません。
