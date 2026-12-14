# Android CLI と Bun の対向確認

Android 16 の AOSP 版でMindTheGapps の Google Setup Wizardを使った結果は、[Android 16 の検証記録](avd16/README.md)にまとめました。以下は Android 12 の記録です。

2026 年 12 月 13 日、Android 12（API 31、Google APIs ARM64 rev.11）の新規 AVD を 2 台用意し、1 台ずつ起動した。両方で QR から MyDPC がインストールされ、Device Owner に登録された。2 回目は追加のダイアログもなく、登録後の確認まで進んだ。

[登録後の画面](owner.png) · [android layout の出力](layout.json) · [QR 内の JSON](payload.json) · [HTTPS の通信記録](https.jsonl)

## サーバーから端末まで

```text
初期設定の QR スキャナー
  → ManagedProvisioning
  → AndroidDownloadManager/12
  → https://10.0.2.2:3443/mydpc.apk       （検証用 HTTPS 中継）
  → http://127.0.0.1:3132/mydpc.apk       （このプロジェクトの Bun）
```

Bun の教材ポートにある `POST /api/qr` には `{"base":"https://10.0.2.2:3443"}` を渡した。エミュレーターから開発 PC に届くアドレスを使い、外部には公開していない。配信ポートが記録した 2 回の GET を以下に示す。時刻は UTC、端末ログは日本時間。

```text
2026-12-12T23:04:41.316Z GET /mydpc.apk 200
2026-12-12T23:08:07.840Z GET /mydpc.apk 200
```

両方とも 2,460,043 バイト。ビルド済み APK、QR 内のチェックサムをデコードした値、HTTPS 中継で記録したレスポンス、端末上の base.apk の SHA-256 が一致した。

```text
e21f7d939f28702c9e1a7d31988bf99394e98766fca2b51ef4ddf7ba179ba8d3
```

## 端末の変化

| 2 回目の時刻（JST） | 観測した内容 |
| --- | --- |
| 08:07:53 | Setup Wizard が QR の読み取りを開始 |
| 08:08:07 | 端末が APK を取得し、Bun が 200 を返す |
| 08:08:08 | Android が APK 全体のハッシュを照合し、インストールに成功 |
| 08:08:09 | MyDPC が完全管理を選択。この後、[同意前の確認](before-consent.txt)ではアプリが存在し、所有者はまだいない |
| 08:08:26 | 同意後に ProvisionFullyManagedDeviceTask が開始 |
| 08:08:33 | MyDPC が管理者の有効化を受信。[所有者一覧](after-consent.txt)に dev.mydpc/.AdminReceiver が出現 |
| 08:08:42 | MyDPC が登録後の確認に成功 |
| 08:08:43 | ManagedProvisioning が RESULT_OK を受け取り、Setup Wizard が enterprise_setup を終了 |

[1 回目の端末ログ](first-run.log) · [2 回目の端末ログ](repeat.log)

1 回目は仮想カメラに静止画を表示した。システムの登録用 Intent が 26 ms 差で 2 回起動し、登録後に「Device is already set up」と表示された。OK を押すと登録後の確認に成功した。APK の GET は 1 回だった。2 回目は映像中の 45 フレームに 1 フレームだけ QR を表示した。登録用 Intent は 1 回で、同じ表示は出なかった。この 2 回だけでは原因は断定できない。

1 回目は登録後、Android CLI で MyDPC のボタンを操作し、ロック画面メッセージの[設定](message.png)と[解除](restored.png)も確認した。

## 使用したコマンドと検証範囲

Android CLI は検証用ディレクトリに展開された 1.1.17205650 を使用。以下は実行したコマンドの抜粋。AVD 名は 2 回目のもの。

```sh
android --sdk "$ANDROID_HOME" sdk install 'system-images;android-31;google_apis;arm64-v8a'
android --sdk "$ANDROID_HOME" emulator list
android --sdk "$ANDROID_HOME" emulator start --headless --cold MyDpcCli12B
android layout --device emulator-5554 --pretty
android input --device emulator-5554 tap text=AndroidWifi
android screen capture --device emulator-5554 -o owner.png
adb -s emulator-5554 shell dpm list-owners
adb -s emulator-5554 shell 'sha256sum $(pm path dev.mydpc | cut -d: -f2)'
adb -s emulator-5554 logcat -d -s ManagedProvisioning MyDPC
```

- 標準の AVD では初期設定が無効のため、隔離した SDK と一時イメージを使用した。API 31 を指定するため AVD の作成には avdmanager を併用した。初期設定を有効化し、エミュレーターの起動時に仮想カメラと書き込み可能な一時システム領域のオプションを追加した。テスト用 CA を信頼させたのは一時 AVD のみ。
- 最初の連続タップは `android layout` で取得した座標を使い、ADB で 6 回続けて送った。その後の画面操作には `android input` を使用。どちらの試行でも MyDPC に対して `android install`、`adb install`、`dpm set-device-owner` は実行していない。
- 登録後の Google サービス画面で規約には同意せず、ADB で MyDPC の MainActivity を開いて現在値を確認した。Device Owner の登録は完了したが、端末の初期設定全体は未完了。実機とホーム画面への遷移は確認していない。
