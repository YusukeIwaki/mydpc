---
name: mydpc-lab
description: MyDPC 教材の実習で、Kotlin の Android Device Owner アプリ、Bun の APK 配信、登録 QR、手動ポリシー同期、アプリ配布、キオスク、FCM と DPC 更新を学習者と段階的に自作する。教材の章や実習を指定されたときに使う。
---

# MyDPC 実習

教材は https://mydpc.vercel.app/ の chapter-1.html から chapter-8.html。手元に src/content があれば該当節を優先する。このスキルだけでも以下の要件で進められる。

学習者の作業フォルダーを起点に、既存の成果を調べ、指定された課題だけを実装する。教材の編集用リポジトリなら成果物は別の実習フォルダーに置く。完成例の取得や履歴からの復元はしない。各段階で、何を予想するか、どのファイルをどう変えたか、何を実測したかを説明する。本人が書くと指定した箇所はヒントとレビューに留める。章だけ指定されたら最初の未完了の課題を進め、結果を一緒に確認してから次へ進む。

端末は管理権限のある検証専用機に限る。端末の初期化は行わない。登録や制限の適用、外部公開は対象と操作が承認されている範囲でのみ行う。端末操作は adb devices で対象を識別し -s で指定する。管理状態と適用済みの制限は配信を止めても残る。

## 第1章

通常のアプリに CAMERA 権限を与えると他のアプリも制御できるか予想してもらい、権限、管理者登録、ポリシー適用の違いを説明する。まだプロジェクトを作らない。

## 第2章 2.3

1. **DPC**　android/ に Kotlin の単一 app モジュールと Gradle Wrapper を新規作成する。Android Studio の空プロジェクトも使える。JDK 17、minSdk 31、targetSdk 36、例として AGP 9.5.3（組み込み Kotlin）、Gradle 9.7.1、compileSdk 37.1。namespace と applicationId は dev.mydpc。署名鍵を次章まで維持する。MainActivity はランチャー。onResume で DevicePolicyManager の isDeviceOwnerApp(packageName) と isAdminActive(ComponentName(this, AdminReceiver::class.java)) を別々に表示し、両方 true なら「Device Owner に登録済み」と表示する。
   - 2.6 節に沿い AdminReceiver を DeviceAdminReceiver から派生。Manifest に android.app.device_admin メタデータと @xml/device_admin の uses-policies に disable-camera を宣言。android.app.action.DEVICE_ADMIN_ENABLED と PROFILE_PROVISIONING_COMPLETE を受ける。onEnabled は時刻を記録するだけ。
   - Receiver と次の両 Activity は exported=true、android.permission.BIND_DEVICE_ADMIN で保護。各 Activity の intent-filter に DEFAULT カテゴリ。GetProvisioningModeActivity は android.app.action.GET_PROVISIONING_MODE のときだけ EXTRA_PROVISIONING_ALLOWED_PROVISIONING_MODES を読み、完全管理が含まれるとき RESULT_OK と EXTRA_PROVISIONING_MODE に PROVISIONING_MODE_FULLY_MANAGED_DEVICE を返す。PolicyComplianceActivity は android.app.action.ADMIN_POLICY_COMPLIANCE かつ上の両条件成立時だけ RESULT_OK。その他は RESULT_CANCELED。どちらも finish()。各結果と時刻を記録し画面に表示。ログタグ MyDPC、例 COMPLIANCE ok=true。識別子や秘密は出さない。
   - android/ で ./gradlew :app:assembleDebug。APK の Manifest と署名を検査。通常インストール時の未登録と登録後の違いを説明。登録用の初期設定中の端末には事前インストールしない。同期・通信は第3章まで追加しない。
2. **APK 配信**　server/apk.ts を作る。Bun で import.meta.dir 基準の ../android/app/build/outputs/apk/debug/app-debug.apk を起動時に一度だけ読み、SHA-256 を16進で表示。127.0.0.1:3132 で GET /mydpc.apk だけ同じバイト列を application/vnd.android.package-archive、no-store で返し、要求を記録。他のパスは404、他のメソッドは405。bun apk.ts で起動し curl と cmp で確認。ディレクトリ全体を公開しない。
3. **QR**　server/ で bun add qrcode。server/qr.ts を作る。呼び出しは bun qr.ts HTTPS配信元 照合用APK 出力PNG。HTTPS のオリジンだけを受理し、資格情報・パス・クエリ・フラグメントを拒否。照合用APKは中継経由で取得したもの。ビルド済み APK とバイト一致しなければ失敗終了。SHA-256 の生32バイトを Base64url（末尾の = なし）にする。android.app.extra.PROVISIONING_DEVICE_ADMIN_ に COMPONENT_NAME、PACKAGE_DOWNLOAD_LOCATION、PACKAGE_CHECKSUM をそれぞれ続けた3キーに dev.mydpc/.AdminReceiver、配信元 + /mydpc.apk、チェックサムを設定。JSON.stringify した文字列を QRCode.toFile で PNG に保存（誤り訂正 M、margin 4、scale 4）。内容を表示し、別の APK では拒否されることを確認。再ビルド時は配信再起動と QR 再作成が必要。

2.4〜2.5 は端末の同意画面を学習者が操作する。付録 B を選んだ場合のみ、実習ルートで bun run avd を使う。コマンドがなければこのスキルの scripts/package.json から avd と avd:clean を追加する。既存の設定は維持する。Apple Silicon Mac 用。課題 1〜3 の後は apk.ts の起動と登録 QR の準備も自動で行う。GApps や証明書の設定を受講者の課題に含めない。実機への変更やホストへの CA 追加はしない。2.7 の ADB 方式なら DPC だけ作り、アカウントなしの専用機に adb install 後、adb shell dpm set-device-owner dev.mydpc/.AdminReceiver。どの経路でも dpm list-owners とアプリの2値を確認。任意のロック画面実験では登録後だけ setDeviceOwnerLockScreenInfo で「MyDPC 検証端末」と null を切り替え、最後は解除する。

## 第3章

- 3.2 では server/lesson.ts で 127.0.0.1:3135 の GET /policy を作る。起動ごとに暗号学的乱数10バイトの小文字16進接続コードを作り Authorization: Bearer で照合。401 と成功を確認。最初は {"disableCamera":true,"passwordComplexity":"medium"} を固定で返す。
- 3.3 では同じ DPC に INTERNET 権限と手動同期を追加。管理の2条件成立時だけ接続先と「ポリシーを同期」を表示。HTTPS のオリジン#接続コードからコードを外し Authorization ヘッダーで送る。リダイレクト禁止。通信は UI スレッド外。JSON は上記2キー限定、真偽値と none/low/medium/high の文字列を厳密に検証後、管理状態を再確認。setCameraDisabled と setRequiredPasswordComplexity を呼び、両方の getter の読み戻しを表示。失敗と前回の成功を区別。自動同期・切替コマンドは作らない。同じ鍵とパッケージの APK を adb install -r で更新する。
- 3.4 で初めて server/policy.json を作り、認証後に毎回ファイルを読んで同じ検証を行う。異常時は500。disableCamera を直接編集し、保存だけでは変わらず手動同期後に禁止・解除されるか確認。3.5 は false と none を保存して再同期し、解除を読み戻してから停止する。

## 第4〜8章の進め方

`Context` に拡張関数や拡張プロパティを追加しない。`MyDpcApp` で `DeviceClient` と `RequiredAppInstaller` を共有する。前の章で作ったものを残し、動機、予想、小さな実装、観察、解除の順で進める。第 3 章の手動同期を残し、第 5 章でポリシーの 2 項目を state にまとめる。`lesson.ts` は全経路で Bearer 認証し、端末 ID はアプリ専用領域に保存した UUID。実習は 1 台限定。第 5 章以降は一時 AVD を使う。

- **第 4 章**　`PUT /端末ID/policyStatus` で端末ごとに最新の 1 件を保存し GET で確認。camera、passwordComplexity の各項目を status、appliedAt、errors に分ける。installedApps は第 4 章では空のオブジェクトにし、sendReport で設定の読み戻し結果を保持。報告を保留して本社との差を観察し、適用せず報告だけを再送する。
- **第 5 章**　FCM の組み込みとトークン管理は既知とする。policy.json を revision と state に分け、Bun の検証も変更。手動同期と FCM の data.policy を同じ処理に通し、リソースごとに比較・適用・読み戻し・リビジョンの保存を直列化。PolicyInbox の単体テストで順序の逆転・重複・欠落時の反映と保存の履歴を検証。実習ルートに Git 管理外の fcm.json を手書きし、message.token に登録トークン、data.policy に JSON 文字列を入れる。gcloud のアクセストークンは Authorization ヘッダーに使い、curl --data-binary @fcm.json で送る。実配信でリビジョン 12、13 が追加の GET なしで反映されることを確認。Firebase は許可された検証プロジェクトとテスト端末に限定。トークンや鍵はログ、教材、Git に残さない。
- **第 6 章**　stock/ に dev.stock を作る。Bun で非公開の実習用 RustFS に APK をハッシュ別に保存。server/apps.json の revision と requiredApps（packageName、versionCode、size、signingCertSha256、apkSha256）に発行時だけ issuedAt と各 apkUrl（GET、3600 秒）を加え data.apps に載せる。鍵や署名付き URL を Git、ログ、回答に残さない。WorkManager で取得と導入を分け、取得は接続後すぐに開始。Range、If-Match、途中ファイルで再起動と通信断に対応。検証済み APK を再利用する。PackageInstaller と setUninstallBlocked の挙動を確認。installedApps に dev.stock の実測 versionCode を報告。403 時は途中ファイルを残し、再配信を待つ。端末から再発行を要求しない。管理者が手動で Bun の targets.ts を実行して未導入・旧版・未報告の端末を選び、同じ revision の一覧に新しい issuedAt と apkUrl を付けて管理者が curl で FCM に再送。定期再配信は行わない。古い通知、重複インストール、拒否後の自動再試行を防ぐ。認証済み GET /端末ID/apps は手動同期時だけ使う。
- **第 7 章**　専用端末化の救済口として debug 限定の LabSignal を作り、ADB の EXIT で許可リストを空にできると確かめてから在庫アプリをロックタスクで開く。LOCKED と解除後の NONE を確認して終了。
- **第 8 章**　旧版に自己更新処理を入れる。第 6 章の requiredApps に dev.stock を残して dev.mydpc を追加し installedApps でも報告。publish.ts で APK を S3 に置き、issue.ts と第 6 章と同じ curl で data.apps に一覧を載せて通知し、必要な場合のみ dpc.apk を取得。更新依頼 ID を保存し、同じ鍵・管理者の新版に更新。MY_PACKAGE_REPLACED を受け、別の仕事で実際の版と依頼 ID を `PUT /端末ID/version` へ報告。Device Owner の維持、同じ一覧の再送で GET が増えないことを確認。ADB のみで検証した場合は FCM 配信と区別する。
