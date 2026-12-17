# MyDPC

会社が従業員に貸し出す端末を例に、Android の端末管理（MDM）を学ぶ教材です。第 1 章で仕組みの全体像をつかみ、第 2 章で Android の初期設定の QR から自作の管理アプリ（DPC）を Device Owner として登録します。第 3 章では、PC で編集したポリシーを検証端末の MyDPC で[同期して適用](#control)し、カメラの禁止と解除を試します。完全管理端末に対応する Android 12 以降のスマートフォンを想定しています。

[教材を読む](https://yusukeiwaki.github.io/mydpc/)　·　[Android アプリ](android/app/src/main/)　·　[Bun サーバー](server/src/)

| 章 | 内容 | 状態 |
| --- | --- | --- |
| [第 1 章](https://yusukeiwaki.github.io/mydpc/chapter-1.html) | 仕組みの全体像（読むだけ） | 公開中 |
| [第 2 章](https://yusukeiwaki.github.io/mydpc/chapter-2.html) | Device Owner としてエンロール（2.1 QR、2.2 ビルドと配信、2.3 端末操作、2.4 登録確認、2.5 実装を読む、2.6 ADB で登録） | 公開中 |
| [第 3 章](https://yusukeiwaki.github.io/mydpc/chapter-3.html) | セキュリティポリシーを同期して適用する（カメラの禁止、パスワード複雑さ） | 公開中 |
| [第 4 章](https://yusukeiwaki.github.io/mydpc/chapter-4.html) | 端末ごとのポリシーステータスの更新と同期時のエラー | 構成案・モック |
| [第 5 章以降](https://yusukeiwaki.github.io/mydpc/roadmap.html) | アプリのインストール、利用制限、初期化などを 1 機能 1 章で追加 | 未執筆 |
| [付録 A](https://yusukeiwaki.github.io/mydpc/appendix-a.html) / [B](https://yusukeiwaki.github.io/mydpc/appendix-b.html) / [C](https://yusukeiwaki.github.io/mydpc/appendix-c.html) | トラブルシューティング、エミュレーター、AOSP の読みどころ | 公開中 |

**初期化してもよい、管理権限のある検証専用機を使ってください。** 初期化するとデータが消えます。登録後にサーバーを止めても管理状態は残ります。解除に初期化が必要になる場合があります。

教材は GitHub Pages で公開しているため、ブラウザーだけで読めます。実習用の QR 作成と APK 配信には、手元の PC で Bun を起動します。初めて実習するときは、次のコマンドでソースコードを取得します。

```sh
git clone https://github.com/YusukeIwaki/mydpc.git
cd mydpc
```

## 付録 B：Android 16 のエミュレーターで試す

[教材の付録 B](https://yusukeiwaki.github.io/mydpc/appendix-b.html)に起動時の処理と AOSP の該当行をまとめました。[実機と Google Play 版の比較](https://yusukeiwaki.github.io/mydpc/verification/setup-wizard.html)と[エミュレーターの検証結果](docs/verification/avd16/README.md)も参照してください。

[第 2 章 2.5.2 節の拡張実習](https://yusukeiwaki.github.io/mydpc/chapter-2.html#mode)では、QR の追加情報と Android が渡す管理モードの候補、IMEI・シリアル番号の有無を確認します。[検証用パッチと実測ログ](docs/verification/decisions/)で登録前後の HTTPS 通信を再現できます。エンロール中、Android は APK を取得しますが、通常版の MyDPC 自身は通信しません。拡張例で登録後の拒否を試すときは、パッチ適用後の `server/` で `MYDPC_HOLD=1 bun run avd` を実行します。[Android 12 の Google Setup Wizard で中断した結果](https://yusukeiwaki.github.io/mydpc/chapter-2.html#google-setup-12)も掲載しています。[第三者による登録を防ぐ設計](https://yusukeiwaki.github.io/mydpc/chapter-2.html#enrollment-security)もあわせて読んでください。

Apple Silicon の Mac で動作確認しました。下記の通常のアプリ用ツールに加え、Android Emulator、Platform Tools、OpenSSL、FFmpeg（libx264 対応）が必要です。初回だけ、足りない SDK パッケージを追加します。

```sh
android sdk install 'platforms;android-37.1' 'platforms;android-36' 'cmdline-tools;20.0' 'system-images;android-36;default;arm64-v8a'
```

リポジトリのルートで次を実行します。通常の教材サーバーを起動していなくても使えます。第 3 章で自作するサーバー（ポート 3135）への HTTPS 中継を同時に起動します。登録だけなら最後の行を `bun run avd` に変更できます。

```sh
cd server
bun install --frozen-lockfile
MYDPC_POLICY=lesson bun run avd
```

[起動スクリプト](android/avd/run.sh)は新規の AVD に Google Setup Wizard を導入し、[専用の Bun サーバー](server/src/avd.ts)で QR を生成して APK を配信します。HTTPS は PC のループバックに限定し、一時 CA はその AVD だけに追加します。実機や既存の AVD には設定しません。

初回は [MindTheGapps 16 ARM64](https://github.com/MindTheGapps/16.0.0-arm64/releases/tag/MindTheGapps-16.0.0-arm64-20261023_034858)（約 500 MiB）を `~/Library/Caches/mydpc/` に保存します。[導入スクリプト](android/avd/mindthegapps.sh)が毎回 SHA-256 を照合し、一時 AVD の SdkSetup を退避して Google Setup Wizard、Google Play 開発者サービス、Play ストア（Phonesky）などを配置します。Play ストアの APK は一時 AVD の `/data` に置き、`/product/priv-app/Phonesky` にマウントします。Google サービスは外部に通信するため、検証専用に使い、個人アカウントは入力しないでください。

1. ターミナルの案内が出たら「Hi there」の文字を 6 回タップします。仮想カメラから QR を読み取ります。
2. Wi-Fi の選択画面が出たら、Connected と表示されていても AndroidWifi をタップします。「Getting your phone ready…」が終わるまで待ちます。
3. 組織の管理についての説明で Next → Accept & continue → Next と進みます。
4. ターミナルに表示された `adb -s <シリアル番号> shell dpm list-owners` で `dev.mydpc/.AdminReceiver,DeviceOwner` を確認します。ウィンドウを閉じると AVD と配信サーバーを破棄します。

[リソースオーバーレイ](android/avd/overlay/res/values/arrays.xml)で Google Play 開発者サービスと Play ストアを完全管理端末の必須アプリに追加します。登録用 QR は通常版と同じ 3 項目です。[検証時](docs/verification/avd16/README.md#google-setup-wizard)は登録後のチェックインが完了し、「Google services」まで進みました。登録の確認だけならここで終了できます。第 3 章に進むときは、残りの初期設定を終えて MyDPC を開き、同じ AVD を起動したままにしてください。

### 一時 AVD をまとめて削除する

`server/` で次を実行します。起動中の場合は別のターミナルを使います。

```sh
bun run avd:clean
```

同じ一時ディレクトリ（`TMPDIR`）内の **すべての MyDPC 一時 AVD** と専用サーバーを終了し、端末データや一時証明書を削除します。異常終了で残った環境も対象です。通常の AVD、SDK、MindTheGapps のダウンロードキャッシュは残ります。

## 第 2 章：実機用の教材と配信サーバーを起動する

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

デバッグ署名の学習用 APK です。実運用には使わないでください。QR に Wi-Fi 認証情報や制御用の鍵は入れません。

### 開発用に ADB で Device Owner として登録する

QR の作り直しを省きたい繰り返しの開発では、USB 接続した検証端末へ ADB から登録する方法もあります（[教材 2.6 節](https://yusukeiwaki.github.io/mydpc/chapter-2.html#adb-owner)）。端末の初期設定はアカウントを追加せずに終え、USB デバッグを有効にして次を実行します。

```sh
cd android
./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell dpm set-device-owner dev.mydpc/.AdminReceiver
adb shell dpm list-owners
```

この方法ではエンロール中の 2 つの Activity は呼ばれません。登録手順そのものの確認には QR を使い、登録後の機能開発では ADB を使うと便利です。第 3 章以降はどちらの方法で登録した端末でも進められます。

<a id="control"></a>

## 第 3 章：セキュリティポリシーの同期

[教材の第 3 章](https://yusukeiwaki.github.io/mydpc/chapter-3.html)に、ポリシーの形、配信 API、適用と読み戻し、制限の解除とエラーの調べ方をまとめました。端末では [PolicySyncer](android/app/src/main/java/dev/mydpc/PolicySync.kt) が取得した JSON を検証し、[DevicePolicyApplier](android/app/src/main/java/dev/mydpc/DevicePolicyApplier.kt) がカメラとパスワードの設定を適用します。画面には Android から読み戻した値を表示します。

```json
{
  "disableCamera": true,
  "passwordComplexity": "medium"
}
```

1. [3.2 節](https://yusukeiwaki.github.io/mydpc/chapter-3.html#policy-server)の例で `server/lesson.ts` を作り、上のポリシーをコードに直接書きます。`server/` で `bun lesson.ts` を起動し、表示された `curl` で確認します。
2. [3.3 節](https://yusukeiwaki.github.io/mydpc/chapter-3.html#policy-sync)では、同じサーバーを動かしたまま、MyDPC に `https://中継先#接続コード` を入力して同期します。一時 AVD は起動時の「第 3 章の中継先」を使い、実機はポート 3135 に HTTPS を中継します。接続コードはどちらも `lesson.ts` の出力を使います。
3. [3.4 節](https://yusukeiwaki.github.io/mydpc/chapter-3.html#policy-flip)で `lesson.ts` を改修し、リクエストごとに [server/policy.json](server/policy.json) を読み込むようにします。再起動して接続コードを更新したら、以降は JSON を編集して再同期するだけで設定を変更できます。

自作版と比較できる[実装例](server/src/policy.ts)もあります。`bun run policy` は `lesson.ts` と同じポートを使います。実装例を AVD 専用の HTTPS ポートで直接動かす場合は `MYDPC_POLICY=1 bun run avd` を使えます。

**検証専用です。** 同期すると MyDPC が取得した内容に従ってカメラと画面ロックの要件を変更します。自分のサーバーからだけ同期し、接続コードは共有しないでください。適用した設定は残るので、終えるときは[3.5 節](https://yusukeiwaki.github.io/mydpc/chapter-3.html#policy-reset)の手順でカメラの禁止を解除し、複雑さを `none` にして再同期してください。サーバー側を書き換えても、端末が同期するまでは反映されません。

## Android の画面構成

[未登録・登録済み・ダークテーマの画面を比較する](docs/verification/material3/README.md)

[MyDPC](android/app/src/main/java/dev/mydpc/DeviceScreen.kt) は、[アプリのテーマ](android/ui/src/main/java/dev/mydpc/ui/MyDpcTheme.kt) で Compose Material 3 の MaterialExpressiveTheme を使います。色は端末のダイナミックカラーとダークテーマの設定に従います。アイコンは [Material Symbols](https://developers.google.com/fonts/docs/material_symbols) です。Android 標準の同意画面は ManagedProvisioning が表示します。

ビルドには SDK Platform 37.1 を使います。MyDPC は Android 12 以降、検証用 AVD は Android 16 が対象です。AVD で初期設定状態を同期する補助プログラムのビルドには、SDK Platform 36 も使います。

## 教材を更新する

公開元は `main` ブランチの [docs/](docs/) です。本文は [guide/pages/](guide/pages/) の章ごとの HTML 断片、共通の枠組みは [guide/layout.html](guide/layout.html) で編集し、`server/` で `bun run docs` を実行すると [ビルド](server/src/build-docs.ts) が目次と前後リンクを付けたページを `docs/` に書き出します。`docs/*.html` を直接編集せず、生成結果も一緒にコミットしてください。push すると GitHub Pages が更新されます。CSS と JavaScript は `docs/style.css` と `docs/guide.js` を直接編集します。手元で配布する単一 HTML は `server/` で `bun run guide` を実行して生成します。

フレームワーク（Astro など）は導入していません。本文は波括弧を含むコード例と SVG 図が多い HTML で、公開は `docs/` 直結のため、レイアウト共通化の利点はこの小さな静的ビルドで得ています。章を増やすときは、断片ファイルを追加し、[ビルドスクリプト](server/src/build-docs.ts) の `pages`、`anchorPage`、`toc` に 1 行ずつ足してください。

## 検証する

```sh
# server/ で実行
bun run typecheck
bun test
bun run docs    # guide/ の断片から docs/ の各章ページを生成
bun run guide   # docs/dist/MyDPC.html に画像・CSS・JS を埋め込む
```

```sh
# android/ で実行
./gradlew :app:assembleDebug :app:lintDebug :app:assembleDebugAndroidTest
# 下記は未登録のテスト用エミュレーターだけを接続して実行
./gradlew :app:connectedDebugAndroidTest
```

Android のテストはモードの候補と登録状態に応じた Activity の返答、ポリシーの解析と接続先の検証、未登録時の拒否を確認します。テスト自体は Device Owner を設定しません。登録済みの端末では、テスト後にアプリをアンインストールできないことがあります。

## この構成で観察したこと

[Android CLI での対向確認の記録](docs/verification/README.md)に、APK 取得時のサーバーログ、登録前後の所有者一覧、アプリの画面をまとめています。

- **Android 12** の検証用 Google APIs イメージで Setup Wizard を有効化し、一時端末だけにテスト用 CA を設定しました。仮想カメラで QR を読み、HTTPS 経由での APK 取得、検証、インストール、管理モードの選択、Device Owner 登録、登録後の確認に成功しました。この経路で `adb install` と `dpm set-device-owner` は使っていません。
- 管理への同意前は `dpm list-owners` が `no owners`、同意後は `dev.mydpc/.AdminReceiver,DeviceOwner` でした。端末上の APK と配信した APK の SHA-256 は一致しました。Google サービスの設定が残る時点でアプリを開き、両方の管理状態を確認しました。
- **Android 16** の AOSP 版に MindTheGapps を加えた環境でも、仮想カメラの QR から ManagedProvisioning で Device Owner 登録を確認しました。別の一時 AVD では通常インストールと ADB による管理者登録を行い、登録前後の Activity の応答と、登録後のロック画面メッセージの設定・解除を確認しました。
- **ポリシー同期**（第 3 章）は、配信 API の認証・検証・ファイル書き換えの反映を Bun のテストで、端末側の解析と適用条件を Android のテストコードで確認しています。実機と AVD での同期の実施は未確認です。
- **Pixel 8a（Android 17 ベータ版）** では、ngrok 経由での APK 取得と MyDPC の Device Owner 登録を[端末と配信サーバーの記録](docs/verification/pixel17.txt)で確認しました。端末や初期設定アプリによって画面や処理の順序は異なります。
