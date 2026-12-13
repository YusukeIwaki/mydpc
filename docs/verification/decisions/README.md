# 初期設定中の MyDPC から Retrofit で通信する

[教材の第 6 章](https://yusukeiwaki.github.io/mydpc/#mode)にある店舗端末の例を、Android 16 の一時 AVD で試すための[パッチ](retrofit.patch)です。通常版の APK は通信しません。パッチを当てたコピーでは MyDPC が登録の前後に 1 回ずつ、開発 PC 上の Bun に HTTPS で問い合わせます。

## どこまで確認できたか

Android 16 AOSP、API 36、arm64-v8a、ビルド BE2A.250530.026.D1 の環境で、検証用の初期設定アプリと Android の ManagedProvisioning を使いました。毎回、新しい AVD で QR の読み取りから始めました。

| Android から呼ばれる Activity | 判断に使った情報 | [許可した回](allowed.txt) | [登録後に拒否した回](denied.txt) |
| --- | --- | --- | --- |
| GetProvisioningModeActivity | OS の候補が `[2, 1]`、QR の用途が `store`、登録番号あり | `POST /mode` → 200、完全管理を選択 | 同左 |
| PolicyComplianceActivity | 所有者と管理者の判定が両方 true、QR の用途と登録番号あり | `POST /complete` → 204、OK を返す | `POST /complete` → 403、キャンセルを返す |

- 許可した回の同意前は `dpm list-owners` が `no owners` でした。この時点ですでに MyDPC の最初の POST は成功しています。
- どちらの回も最終的に MyDPC が Device Owner で、`device_provisioned` と `user_setup_complete` はともに 1 でした。**サーバーが確定を拒否した回もホームに進みました。**
- ログは抜粋です。Bun は UTC、端末は日本時間です。PC と AVD の時計にはわずかなずれがあります。処理の順序をミリ秒単位で比較するときは同じ端末のログを使います。

## IMEI とシリアル番号はどちらの Intent に届いたか

[追加の試験](identifiers.txt)では、2 つの Activity でそれぞれ `EXTRA_PROVISIONING_IMEI` と `EXTRA_PROVISIONING_SERIAL_NUMBER` の文字列が空白でも `Build.UNKNOWN` でもないか確認しました。パッチにはこの確認処理を含めています。値自体を端末のログに書いたり、サーバーへ送ったりはしません。

| Intent | IMEI | シリアル番号 | QR の用途と登録番号 |
| --- | --- | --- | --- |
| GET_PROVISIONING_MODE | あり | あり | あり |
| ADMIN_POLICY_COMPLIANCE | なし | なし | あり |

最初の POST の直後に `dpm list-owners` は `no owners` でした。この結果は、[Android が最初の Intent に識別情報を加える条件](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/preprovisioning/PreProvisioningActivityController.java#807)と、[登録後の Intent に追加する項目](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/common/PolicyComplianceUtils.java#126)に対応します。仮想端末での値の有無だけを調べた試験です。[正規の端末かどうかを確認する設計](https://yusukeiwaki.github.io/mydpc/#enrollment-security)は実装していません。

## 自分の Mac で試す

[エミュレーターの準備](https://yusukeiwaki.github.io/mydpc/#avd)を済ませた Apple Silicon Mac を想定しています。通常版のビルドや実機用の QR と混ざらないよう、別のディレクトリに取得します。ポート 48743 を空けておいてください。

```sh
git clone https://github.com/YusukeIwaki/mydpc.git mydpc-online
cd mydpc-online
git apply --check docs/verification/decisions/retrofit.patch
git apply docs/verification/decisions/retrofit.patch
cd server
bun install --frozen-lockfile
bun run avd
```

1. ターミナルに「6 回タップしてください」と出たら、検証用の「ようこそ」を 6 回タップします。仮想カメラの QR はこの実験用に Bun が生成したものです。
2. Next → Accept & continue → Next の順に進みます。Bun のログに APK 取得の GET と MyDPC からの POST が 2 回出ます。
3. 別のターミナルで次を実行します。端末名は起動時に表示された一時 AVD のものに合わせます。

```sh
serial=emulator-5554
adb -s "$serial" logcat -d -s MyDPC MyDpcSetup ManagedProvisioning
adb -s "$serial" shell dpm list-owners
adb -s "$serial" shell settings get global device_provisioned
adb -s "$serial" shell settings get secure user_setup_complete
```

4. AVD を閉じると、その端末と専用の配信サーバーが破棄されます。次に、コピーの `server/src/avd.ts` にある `const allowed` を以下に置き換え、同じ `server/` で `bun run avd` をもう一度実行します。これで登録後の照会だけが 403 になります。

```ts
const allowed = path === "/mode" && req.headers.get("X-Demo-Ticket") === "demo-01";
```

5. 同じ手順で登録し、`COMPLIANCE ok=false` の後のログを確認します。Activity の再開順を調べる場合はイベントログも見ます。

```sh
adb -s "$serial" logcat -b events -d | grep -E 'FinalizationInsideSuwActivity|PolicyComplianceActivity'
```

## QR から HTTP のリクエストまで

- Bun は通常の 3 項目に `android.app.extra.PROVISIONING_ADMIN_EXTRAS_BUNDLE` を加えます。中身は `dev.mydpc.plan = store` と `dev.mydpc.ticket = demo-01` です。検証用の初期設定アプリが 2 つの文字列を `PersistableBundle` に変換します。
- MyDPC は 2 回とも起動時の Intent から用途と登録番号を取得します。候補と用途、または登録状態と用途を端末上で確認し、条件を満たすときだけ登録番号を `X-Demo-Ticket` で送ります。サーバーは候補一覧や端末の識別子を受け取りません。
- サーバーの判定は固定のテストデータとの照合です。申請の保管、有効期限の検証、認証や重複登録の防止は実装していません。QR に再利用できる認証情報を入れないでください。
- 接続先は `https://10.0.2.2:48743/` に固定しています。開発 PC 上の Bun はループバックだけで待ち受け、検証用 AVD の一時 CA を使います。DPC は `INTERNET` 権限、Retrofit 3.0.0、OkHttp 4.12.0 を使い、呼び出しの上限を 10 秒に設定しています。公開インターネットへの到達性や実機の初期設定中の通信は未検証です。
- このコピーは `bun run avd` 専用です。通常の `/lab` は登録番号を生成しません。通常版の実習やテストには元のリポジトリを使います。

## 403 のあとに初期設定が完了した理由

[再試験の端末ログ](repeat.txt)と Android 16 の公開タグ `android-16.0.0_r1` を照らし合わせると、2 つの結果が異なった経緯を説明できます。

1. 12:33:19.085 に DPC が拒否を記録し、`RESULT_CANCELED` で終了します。直前まで停止していた Android の `FinalizationInsideSuwActivity` が再開し、[親クラスの onStart()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#106) で最終処理をもう一度試します。
2. 12:33:19.096 に [DPC の二重起動を避ける分岐](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationInsideSuwControllerLogic.java#137) に入ります。この分岐は「子の Activity を起動しなかった」と返します。
3. [親クラスの処理](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationActivityBase.java#129) は完了を記録し、`RESULT_OK` で終了を要求します。イベントログの `wm_finish_activity` は 12:33:19.103 です。
4. DPC の結果が [onActivityResult()](https://android.googlesource.com/platform/packages/apps/ManagedProvisioning/+/android-16.0.0_r1/src/com/android/managedprovisioning/finalization/FinalizationInsideSuwActivity.java#53) に届いたのは 12:33:19.105 でした。ここでは `resultCode = 0` が記録されています。12:33:19.162 に[検証用の初期設定アプリ](../../../android/avd-setup/src/main/java/dev/mydpc/avdlab/SetupActivity.kt#L110)が最終処理の結果として受け取ったのは `-1` でした。

この順序は検証環境で観測したものです。すべての Android でキャンセルが無視されるとは言えません。サーバーの承認が必須なら、登録前に申請を検証し、承認されるまで業務データへのアクセスも許可しない設計にします。
