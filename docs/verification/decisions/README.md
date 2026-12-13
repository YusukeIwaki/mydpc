# 登録後の確認で MyDPC が Android に返す結果を試す

[教材の第 6 章](https://yusukeiwaki.github.io/mydpc/#rejected)の[拡張用パッチ](retrofit.patch)です。通常版は端末内で管理状態を確認します。パッチを当てると MyDPC が登録前に `POST /mode`、登録後に `POST /complete` を送ります。

**Android に返す Activity の結果は MyDPC が決めます。** 登録が確定し、所有者と管理者の状態を確認できたら `RESULT_OK`、利用者が「実習を中断」を押したら `RESULT_CANCELED` を返します。未承認の間は画面を開いたままにして、再確認か中断を待ちます。

ログに出てくる HTTP 403（拒否）や 204（登録確定）は、MyDPC と Bun の間で決めた API の応答です。Google Setup Wizard がこれらの番号を要求することはありません。

## Android 12 と 16 での実測

どちらも新しい AVD で「ようこそ」から QR を読み、同じ APK をダウンロードしました。SHA-256 は `861a2e55f5d3691ef627514d27567f116aa801e43c07bb09422f148d51ac91b0` でした。

| 操作 | Android 12・Google Setup Wizard | Android 16・検証用の初期設定アプリ |
| --- | --- | --- |
| 登録後の照会で未承認と分かる | MyDPC に留まる | MyDPC に留まる |
| 中断して `RESULT_CANCELED` を返す | Google 側に 0 が届き、同じ確認画面を再度開く | Android が −1 を返す。初期設定アプリが未確定と確認し、中断する |
| 承認後に `RESULT_OK` を返す | 企業登録を終えて Google サービスの設定へ | 初期設定アプリも確定を確認し、ホームへ |
| 記録 | [QR から中断・再確認まで](android12-google.txt) | [中断した回](android16-cancel.txt)・[再確認した回](android16-retry.txt) |

- **Android 12** は API 31 の Google APIs 版 ARM64 rev.11（SE1A.220630.001.A1）です。検証用コピーの `ro.setupwizard.mode` を `REQUIRED` にし、同梱の `SetupWizardPrebuilt.apk`（231.388840448）で「Hi there」を 6 回タップしました。仮想カメラに QR を表示し、検証用の一時 CA だけをこの AVD に追加しました。Android 16 用の初期設定アプリは使っていません。
- [中断直後のログ](android12-google.txt)では `EnterpriseSetupWrapper` が `RESULT_CANCELED` を受け、`PROVISION_FINALIZATION` を再実行しました。再び 403 で止まり、許可後の再確認で初めて `enterprise_setup` が終了しました。Google サービスの設定画面で操作を終えたため、端末全体の初期設定は未完了です。
- **Android 16** は AOSP API 36、arm64-v8a（BE2A.250530.026.D1）です。中断と再確認は別々の AVD で試しました。中断後は `device_provisioned` と `user_setup_complete` が両方 0、許可して再確認した後は両方 1 でした。どちらの端末も Device Owner は MyDPC です。
- 公開ソースでは最終処理を試す場所が [Android 12 の onCreate()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-12.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#85) と [Android 16 の onStart()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#106) で異なります。Google 側の再実行は今回のログで観測しました。端末や初期設定アプリが変わると動きも変わり得ます。
- ログは抜粋です。Bun は UTC、端末は日本時間です。PC と AVD の時計にはわずかなずれがあります。処理の順序をミリ秒単位で比較するときは同じ端末のログを使います。

## Android 16 の AVD で再現する

[エミュレーターの準備](https://yusukeiwaki.github.io/mydpc/#avd)を済ませた Apple Silicon Mac を想定しています。通常版のビルドや実機用の QR と混ざらないよう、別のディレクトリに取得します。ポート 48743 を使います。

```sh
git clone https://github.com/YusukeIwaki/mydpc.git mydpc-online
cd mydpc-online
git apply --check docs/verification/decisions/retrofit.patch
git apply docs/verification/decisions/retrofit.patch
cd server
bun install --frozen-lockfile
MYDPC_HOLD=1 bun run avd
```

1. 「6 回タップしてください」と出たら、「ようこそ」を 6 回タップします。Next → Accept & continue → Next と進みます。
2. `POST /complete 403` が出て、端末に[確認画面](../../images/denied.png)が表示されます。「もう一度確認」を押しても、許可するまで 403 が続きます。
3. **中断を試す場合**は「実習を中断」を押します。Android が OK を返しても、検証用の初期設定アプリの `GET /status` は 403 です。[中断画面](../../images/stopped.png)が出て、ホームに進みません。ウィンドウを閉じ、次の実験にはもう一度同じコマンドで新しい AVD を作ります。
4. **許可を試す場合**は、確認画面のまま、Bun が起動時に表示した `touch` コマンドを別のターミナルで実行します。これは開発 PC で管理者の許可を模擬する操作です。ファイルを作った時点では登録は未確定です。
5. 端末で「もう一度確認」を押します。`POST /complete 204` に続いて `GET /status 204` が出て、ホームに進みます。ウィンドウを閉じると一時 AVD、許可ファイル、専用サーバーが破棄されます。

`MYDPC_HOLD=1` を外すと最初から許可する例になります。照会先は今回の AVD 1 台だけを扱う一時サーバーです。登録が確定したかどうかはサーバーのメモリーに保持し、同じ申請の再照会には同じ結果を返します。Google Setup Wizard は教材独自の `GET /status` を呼びません。

### 確認用のコマンド

端末名は起動時に表示された一時 AVD のものに合わせてください。

```sh
serial=emulator-5554
adb -s "$serial" logcat -d -s MyDPC MyDpcSetup ManagedProvisioning SetupWizard
adb -s "$serial" shell dpm list-owners
adb -s "$serial" shell settings get global device_provisioned
adb -s "$serial" shell settings get secure user_setup_complete
adb -s "$serial" logcat -b events -d | grep -E 'FinalizationInsideSuwActivity|PolicyComplianceActivity'
```

## IMEI とシリアル番号はどちらの Intent に届いたか

[追加の試験](identifiers.txt)では、2 つの Activity でそれぞれ `EXTRA_PROVISIONING_IMEI` と `EXTRA_PROVISIONING_SERIAL_NUMBER` の文字列が空白でも `Build.UNKNOWN` でもないか確認しました。パッチにはこの確認処理を含めています。値自体を端末のログに書いたり、サーバーへ送ったりはしません。

| Intent | IMEI | シリアル番号 | QR の用途と登録番号 |
| --- | --- | --- | --- |
| GET_PROVISIONING_MODE | あり | あり | あり |
| ADMIN_POLICY_COMPLIANCE | なし | なし | あり |

最初の POST の直後に `dpm list-owners` は `no owners` でした。この結果は、[Android が最初の Intent に識別情報を加える条件](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/preprovisioning/PreProvisioningActivityController.java#807)と、[登録後の Intent に追加する項目](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/common/PolicyComplianceUtils.java#126)に対応します。仮想端末での値の有無だけを調べた試験です。[正規の端末かどうかを確認する設計](https://yusukeiwaki.github.io/mydpc/#enrollment-security)は実装していません。

## QR から HTTP のリクエストまで

- Bun は通常の 3 項目に `android.app.extra.PROVISIONING_ADMIN_EXTRAS_BUNDLE` を加えます。中身は `dev.mydpc.plan = store` と `dev.mydpc.ticket = demo-01` です。検証用の初期設定アプリが 2 つの文字列を `PersistableBundle` に変換します。
- MyDPC は 2 回とも起動時の Intent から用途と登録番号を取得します。候補と用途、または登録状態と用途を端末上で確認し、条件を満たすときだけ登録番号を `X-Demo-Ticket` で送ります。サーバーは候補一覧や端末の識別子を受け取りません。
- サーバーの判定は固定のテストデータとの照合です。申請の保管、有効期限の検証、認証や重複登録の防止は実装していません。QR に再利用できる認証情報を入れないでください。
- 接続先は `https://10.0.2.2:48743/` に固定しています。開発 PC 上の Bun はループバックだけで待ち受け、検証用 AVD の一時 CA を使います。DPC は `INTERNET` 権限、Retrofit 3.0.0、OkHttp 4.12.0 を使い、呼び出しの上限を 10 秒に設定しています。公開インターネットへの到達性や実機の初期設定中の通信は未検証です。
- このコピーの起動手順は Android 16 の `bun run avd` 専用です。通常の `/lab` は登録番号を生成しません。通常版の実習やテストには元のリポジトリを使います。

## 参考資料　修正前に 403 のあとで初期設定が完了した理由

以下は以前の実装の記録です。[許可した回](allowed.txt)と[拒否した回](denied.txt)の両方でホームに進みました。現在のパッチでは拒否直後の終了をやめ、検証用の初期設定アプリもサーバーの確定を確認します。

[再試験の端末ログ](repeat.txt)と Android 16 の公開タグ `android-16.0.0_r1` を照らし合わせると、2 つの結果が異なった経緯を説明できます。

1. 12:33:19.085 に DPC が拒否を記録し、`RESULT_CANCELED` で終了します。直前まで停止していた Android の `FinalizationInsideSuwActivity` が再開し、[親クラスの onStart()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#106) で最終処理をもう一度試します。
2. 12:33:19.096 に [DPC の二重起動を避ける分岐](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationInsideSuwControllerLogic.java#137) に入ります。この分岐は「子の Activity を起動しなかった」と返します。
3. [親クラスの処理](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#129) は完了を記録し、`RESULT_OK` で終了を要求します。イベントログの `wm_finish_activity` は 12:33:19.103 です。
4. DPC の結果が [onActivityResult()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationInsideSuwActivity.java#53) に届いたのは 12:33:19.105 でした。ここでは `resultCode = 0` が記録されています。12:33:19.162 に[検証用の初期設定アプリ](../../../android/avd-setup/src/main/java/dev/mydpc/avdlab/SetupActivity.kt#L110)が最終処理の結果として受け取ったのは `-1` でした。

この順序は検証環境で観測したものです。すべての Android でキャンセルが無視されるとは言えません。サーバーの承認が必須なら、登録前に申請を検証し、承認されるまで業務データへのアクセスも許可しない設計にします。
