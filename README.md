# MyDPC

Android の初期設定で QR を読み、自作の DPC を Device Owner として登録する実習です。完全管理端末に対応する Android 12 以降のスマートフォンを想定しています。アカウント登録や遠隔管理のサーバーは使いません。

[図解と操作手順を読む](https://yusukeiwaki.github.io/mydpc/)　·　[Android アプリ](android/app/src/main/)　·　[Bun サーバー](server/src/)

**初期化してもよい、管理権限のある検証専用機を使ってください。** 初期化するとデータが消えます。登録後にサーバーを止めても管理状態は残ります。解除に初期化が必要になる場合があります。

教材は GitHub Pages で公開しているため、ブラウザーだけで読めます。実習用の QR 作成と APK 配信には、手元の PC で Bun を起動します。初めて実習するときは、次のコマンドでソースコードを取得します。

```sh
git clone https://github.com/YusukeIwaki/mydpc.git
cd mydpc
```

## Android 16 のエミュレーターで試す

[教材の第 8 章](https://yusukeiwaki.github.io/mydpc/#avd)に起動時の処理と AOSP の該当行をまとめました。[実機と Google Play 版の比較](https://yusukeiwaki.github.io/mydpc/verification/setup-wizard.html)と[エミュレーターの検証結果](docs/verification/avd16/README.md)も参照してください。

[第 6 章の拡張実習](https://yusukeiwaki.github.io/mydpc/#mode)では、QR の追加情報と Android が渡す管理モードの候補、IMEI・シリアル番号の有無を確認します。[検証用パッチと実測ログ](docs/verification/decisions/)で登録前後の HTTPS 通信を再現できます。通常版は通信しません。拡張例で登録後の拒否を試すときは、パッチ適用後の `server/` で `MYDPC_HOLD=1 bun run avd` を実行します。[Android 12 の Google Setup Wizard で中断した結果](https://yusukeiwaki.github.io/mydpc/#google-setup-12)も掲載しています。[第三者による登録を防ぐ設計](https://yusukeiwaki.github.io/mydpc/#enrollment-security)もあわせて読んでください。

Apple Silicon の Mac で動作確認しました。下記の通常のアプリ用ツールに加え、Android Emulator、Platform Tools、OpenSSL、FFmpeg（libx264 対応）が必要です。初回だけ、足りない SDK パッケージを追加します。

```sh
android sdk install 'platforms;android-37.1' 'platforms;android-36' 'cmdline-tools;20.0' 'system-images;android-36;default;arm64-v8a'
```

リポジトリのルートで次を実行します。通常の教材サーバーを起動していなくても使えます。

```sh
cd server
bun install --frozen-lockfile
bun run avd
```

初回起動時にいったんホーム画面が出ます。端末名と「6 回タップしてください」がターミナルに出たら、検証用の「ようこそ」を 6 回タップします。QR 読み取り後に Next → Accept & continue → Next と進み、ホームに戻ったらアプリ一覧で MyDPC を開きます。設定する対象は新規の一時 AVD だけです。ウィンドウを閉じるとその AVD とサーバーを破棄します。

- [起動処理](android/avd-setup/run.sh)で Android 16 AOSP の userdebug イメージに検証用の初期設定アプリと許可リストを配置し、OS 内部の初期設定状態をテスト用 API で同期します。実機や既存の AVD には適用しません。
- [初期設定アプリ](android/avd-setup/src/main/java/dev/mydpc/avdlab/SetupActivity.kt)は検証用の特権アプリです。通常の Gradle ビルドから分離しています。MyDPC 本体に特権は付けません。
- [専用の Bun サーバー](server/src/avd.ts)が APK と QR を同じバイト列から作ります。HTTPS は PC のループバックに限定し、一時 CA の信頼先は検証用 AVD です。証明書は 1 日で期限が切れるため、期限切れの場合は AVD を閉じて作り直します。

## 実機用の教材と配信サーバーを起動する

JDK 17、Android SDK Platform 37.1、Build Tools 36.0.0、Bun を使います。Android Studio では `android/` を開きます。以下はリポジトリのルートからの実行例です。

```sh
# macOS で Homebrew の openjdk@17 を使う場合
export JAVA_HOME="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"

cd android
./gradlew :app:assembleDebug
cd ../server
bun install --frozen-lockfile
bun start
```

| 接続先 | 役割 |
| --- | --- |
| [教材](http://127.0.0.1:3131/) | 図解、操作手順、Kotlin と AOSP の解説 |
| [QR 作成](http://127.0.0.1:3131/lab) | HTTPS の配信元を入力し、配信内容を照合して QR を表示 |
| [APK](http://127.0.0.1:3132/mydpc.apk) | 起動時点の `android/app/build/outputs/apk/debug/app-debug.apk` |

1. **3132 だけ**を、端末が信頼する HTTPS の配信元からアクセスできるようにします。例えば [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) を使う場合は、別のターミナルで `cloudflared tunnel --url http://127.0.0.1:3132` を実行します。URL を知っている人は APK を取得できます。
2. QR 作成画面に HTTPS の配信元を貼り付けます。パスは不要です。ブラウザから APK を取得でき、ハッシュが一致すると QR が表示されます。環境変数 `PUBLIC_BASE_URL` で入力欄の初期値を指定できます。
3. 端末の初期設定の先頭で同じ場所を 6 回タップします。専用のカメラで読み取り、Wi-Fi、管理内容の確認、残りの初期設定を進めます。対応状況や画面の順序は機種によって異なります。
4. アプリ一覧から MyDPC を開きます。`isDeviceOwnerApp → true` と `isAdminActive → true` を確認します。任意で「ロック画面のメッセージ」をオンにし、確認後はオフに戻します。
5. HTTPS 中継と Bun をそれぞれ Ctrl+C で止めます。ビルドし直したときは Bun の再起動と QR の再作成が必要です。既存の QR に対応する APK を指定して起動する場合は環境変数 `MYDPC_APK_PATH` を使えます。

デバッグ署名の学習用 APK です。実運用には使わないでください。QR に Wi-Fi 認証情報を入れず、アプリから端末情報を送信する処理もありません。

## Android の画面構成

[未登録・登録済み・ダークテーマの画面を比較する](docs/verification/material3/README.md)

[MyDPC](android/app/src/main/java/dev/mydpc/DeviceScreen.kt) と [検証用の初期設定アプリ](android/avd-setup/src/main/java/dev/mydpc/avdlab/SetupScreen.kt) は、[共通テーマ](android/ui/src/main/java/dev/mydpc/ui/MyDpcTheme.kt) で Compose Material 3 の MaterialExpressiveTheme を使います。色は端末のダイナミックカラーとダークテーマの設定に従います。アイコンは [Material Symbols](https://developers.google.com/fonts/docs/material_symbols) です。Android 標準の同意画面は ManagedProvisioning が表示します。

ビルドには SDK Platform 37.1 を使います。MyDPC は Android 12 以降、検証用 AVD は Android 16 が対象です。AVD で初期設定状態を同期する補助プログラムのビルドには、SDK Platform 36 も使います。

## 教材を更新する

公開元は `main` ブランチの [docs/](docs/) です。HTML、CSS、JavaScript、画像を変更して push すると GitHub Pages が更新されます。手元で配布する単一 HTML は `server/` で `bun run guide` を実行して生成します。

## 検証する

```sh
# server/ で実行
bun run typecheck
bun test
bun run guide   # docs/dist/MyDPC.html に画像・CSS・JS を埋め込む
```

```sh
# android/ で実行
./gradlew :app:assembleDebug :app:lintDebug :app:assembleDebugAndroidTest
# 下記は未登録のテスト用エミュレーターだけを接続して実行
./gradlew :app:connectedDebugAndroidTest
```

Android のテストはモードの候補と登録状態に応じた Activity の返答を検査します。テスト自体は Device Owner を設定しません。登録済みの端末では、テスト後にアプリをアンインストールできないことがあります。

## この構成で観察したこと

[Android CLI での対向確認の記録](docs/verification/README.md)に、APK 取得時のサーバーログ、登録前後の所有者一覧、アプリの画面をまとめています。

- **Android 12** の検証用 Google APIs イメージで Setup Wizard を有効化し、一時端末だけにテスト用 CA を設定しました。仮想カメラで QR を読み、HTTPS 経由での APK 取得、検証、インストール、管理モードの選択、Device Owner 登録、登録後の確認に成功しました。この経路で `adb install` と `dpm set-device-owner` は使っていません。
- 管理への同意前は `dpm list-owners` が `no owners`、同意後は `dev.mydpc/.AdminReceiver,DeviceOwner` でした。端末上の APK と配信した APK の SHA-256 は一致しました。Google サービスの設定が残る時点でアプリを開き、両方の管理状態を確認しました。
- **Android 16** の AOSP 版でも、仮想カメラの QR から ManagedProvisioning で Device Owner 登録を確認しました。別の一時 AVD では通常インストールと ADB による管理者登録を行い、登録前後の Activity の応答と、登録後のロック画面メッセージの設定・解除を確認しました。
- 端末メーカーごとの初期設定、公開中継サービス、物理端末では未検証です。詳しいログ、失敗時の確認箇所、関連する AOSP のソースは教材にあります。
