# Android 16 で QR から Device Owner になるまで

[再現手順](../../../README.md) · [起動スクリプト](../../../.agents/skills/mydpc-lab/scripts/run.sh) · [教材の付録 B](https://mydpc.vercel.app/appendix-b.html#avd)

## 実習スキルから作った DPC の登録

2026 年 12 月 18 日、空の実習フォルダーで [mydpc-lab](../../../.agents/skills/mydpc-lab/SKILL.md) に沿って DPC、apk.ts、qr.ts を作成しました。配布用アーカイブを展開し、起動ツールに検証用の `-no-window` を加えて一時 AVD を起動しました。仮想カメラから QR を読み取り、初期設定から登録しました。

| 確認した時点 | 観測結果 |
| --- | --- |
| APK の取得後、管理への同意前 | `dpm list-owners` は `no owners` |
| 同意後 | `dev.mydpc/.AdminReceiver,DeviceOwner` |
| 登録後の確認 | `COMPLIANCE ok=true`。アプリの `isDeviceOwnerApp` と `isAdminActive` は両方とも `true` |

配信時と端末上の APK で SHA-256 はともに `00a86198465301c7af9d40f984cd75706b0617568ff1aadaf6914768c2a88e74` でした。この値は今回のビルド固有です。

## 以前の実装での手動同期

第 3 章の検証では、ADB で Device Owner に登録した別の Android 16 AVD と、3.4 節の lesson.ts を使いました。policy.json の disableCamera を true → false → true と編集しました。保存だけでは制限は変わらず、手動同期のたびに別のアプリからの Camera2 API 呼び出しが禁止 → 許可 → 禁止に変わりました。最後に false と none を同期して解除しました。

## Google Setup Wizard

2026 年 12 月 14 日、Android 16（API 36、AOSP default ARM64）の一時 AVD で、MyDPC の Device Owner 登録と Google の登録後チェックインに成功し、[Google services 画面](google-services.png)まで進みました。Google サービスへの同意やホーム画面への移動は行っていません。

[静的リソースオーバーレイ](../../../.agents/skills/mydpc-lab/scripts/overlay/res/values/arrays.xml)を一時 AVD の `/product/overlay/` に配置しました。起動時に `dumpsys device_policy` で次の 2 件を確認します。

```text
vendor_required_apps_managed_device: 2 apps
  0: com.android.vending
  1: com.google.android.gms
```

QR は従来どおり 3 項目です。管理への同意前は `no owners` でした。同意時にカメラやカレンダーなど 8 件がユーザー 0 から削除されました。登録後も `pm path` で Phonesky と GmsCore の両方を確認でき、`dpm list-owners` は `dev.mydpc/.AdminReceiver,DeviceOwner,Affiliated` を示しました。

```text
14:03:17.194  Bun          GET /mydpc.apk 200
14:03:23.276  MyDPC        MODE ok=true
14:03:32.492  MyDPC        ADMIN ok=true
14:04:06.975  MyDPC        COMPLIANCE ok=true
14:04:12.486  SetupWizard  Checkin complete
```

なお、登録前に Google Play 開発者サービスのバックグラウンド処理で `Unexpected safety source: AdvancedProtection` も記録されました。上記経路はその後に完了しました。

## 必須アプリの追加前に Play ストアだけを導入した場合

2026 年 12 月 14 日、AOSP 版の新規 AVD に MindTheGapps の Play ストア（Phonesky）を追加して検証しました。登録用 QR は従来と同じ 3 項目です。Google Play 開発者サービスと Play ストアは、同意前にはどちらもユーザー 0 で利用できました。

```text
13:54:30.424  Checkin              Checkin Operation finished with result: SUCCESS
13:55:25.440  Bun                  GET /mydpc.apk 200
13:55:40.079  DevicePolicyManager  Deleting package [com.android.vending] as user 0
13:55:40.079  DevicePolicyManager  Deleting package [com.google.android.gms] as user 0
13:55:40.525  MyDPC                ADMIN ok=true
13:56:03.237  MyDPC                COMPLIANCE ok=true
13:56:03.299  GooglePlayServicesUtil  com.google.android.setupwizard requires Google Play services, but they are missing.
```

時刻は日本時間です。登録後の `dpm list-owners` は MyDPC を Device Owner として表示しました。一方、上記 2 パッケージの `dumpsys package` はどちらもユーザー 0 で `installed=false` でした。Google Setup Wizard の GmsCheckin で「Checking for updates…」が表示され、GoogleApiManager が `SERVICE_UPDATING` を記録しました。

## Play ストア追加前の検証

2026 年 12 月 14 日、AOSP 版の新規 AVD に MindTheGapps 16 ARM64（20261023_034858）の一部を手動で組み込み、[Google の初期画面](../../images/avdstart.png)から登録を検証しました。この手順を `server/` の `bun run avd` にまとめました。

- Google Setup Wizard 235.734502128 の WelcomeActivity を 6 回タップし、QrScanXActivity が仮想カメラから QR を読み取りました。SdkSetup を無効化するだけでは OS が初期設定アプリを 2 件検出し、Wi-Fi 選択で権限エラーになりました。APK を検索対象から退避すると Google 側に NETWORK_SETUP_WIZARD が付与されました。
- AndroidWifi を選ぶと Google のチェックインでエラーが記録されましたが、約 90 秒後に ManagedProvisioning に進みました。13:21:48（日本時間）にサーバーが GET /mydpc.apk に 200 を返しました。配信元と端末の APK の SHA-256 はともに `582b139c2e51ee2bdb16d86f4554cba1d6d6a31ea716794735743f19470c518b` でした。
- [同意画面](../../images/avdconsent.png)では `no owners`、同意後は `User  0: admin=dev.mydpc/.AdminReceiver,DeviceOwner,Affiliated` でした。MyDPC のインストールと登録に `adb install` と `dpm set-device-owner` は使っていません。

MyDPC が記録したログは以下のとおりです。登録後は Google の GmsCheckin 画面で検証を終えました。

```text
12-14 13:22:11.095  8862  8862 I MyDPC   : MODE ok=true
12-14 13:22:40.522  8862  8862 I MyDPC   : ADMIN ok=true
12-14 13:23:18.551  8862  8862 I MyDPC   : COMPLIANCE ok=true
```

## Play ストア追加前の再検証

同日、別の一時 AVD を `cd server && bun run avd` で起動しました。Google の「Hi there」を 6 回タップして [AndroidWifi](../../images/avdwifi.png) を選択しました。13:31:54 に APK の取得が成功し、端末上の SHA-256 は上記の配信元と一致しました。同意前は `no owners`、同意後は `User  0: admin=dev.mydpc/.AdminReceiver,DeviceOwner,Affiliated` でした。

```text
12-14 13:32:23.547  5426  5426 I MyDPC   : MODE ok=true
12-14 13:32:48.912  5426  5426 I MyDPC   : ADMIN ok=true
12-14 13:33:22.374  5426  5426 I MyDPC   : COMPLIANCE ok=true
```

登録後の確認に成功した後、前面のウィンドウは `Application Error: com.google.android.setupwizard` になりました。原因は未特定です。ホーム画面まで初期設定が完了することは確認できていません。
