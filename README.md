# MyDPC

[自作 DPC で学ぶ Android MDM 入門](https://mydpc.vercel.app/) は、会社から貸し出すスマートフォンを例に、端末管理の仕組みを学ぶ教材です。空のフォルダーから始め、Android の管理アプリと配信サーバーを自分で作ります。

| 章 | 実習 |
| --- | --- |
| [第 1 章](https://mydpc.vercel.app/chapter-1.html) | アプリの権限と端末の管理権限の違いを考えます。準備は不要です。 |
| [第 2 章](https://mydpc.vercel.app/chapter-2.html#setup) | Kotlin で DPC、Bun で APK 配信サーバーと QR 作成ツールを作り、Device Owner として登録します。 |
| [第 3 章](https://mydpc.vercel.app/chapter-3.html) | ポリシー配信 API と同期ボタンを追加し、`server/policy.json` を直接編集してカメラの禁止と解除を試します。 |
| [第 4 章（構成案）](https://mydpc.vercel.app/chapter-4.html) | 端末から適用結果を報告する仕組みを考えます。 |

## 教材をローカルで読む

Bun があればリポジトリのルートで次のコマンドを実行するだけです。依存パッケージのインストールや事前ビルドは不要です。

```sh
bun run dev
```

[http://127.0.0.1:3131/](http://127.0.0.1:3131/) を開きます。本文やスタイルを編集したらブラウザーを再読み込みしてください。Ctrl+C で停止します。

## エミュレーターを起動する（Apple Silicon Mac）

```sh
bun run avd
```

リポジトリのルートでは、DPC がなくても Android 16 の初期設定画面まで進みます。第 2 章の課題 1〜3 を終えた実習フォルダーで同じコマンドを実行すると、自作の APK 配信サーバーと登録 QR も用意します。リポジトリから実習フォルダーを指定する場合は `bun run avd ~/mydpc` のように実行します。

初回の必要ツールは[付録 B](https://mydpc.vercel.app/appendix-b.html)を参照してください。初回は約 500 MiB の追加ダウンロードがあります。起動のたびに新しい検証用端末を作ります。個人アカウントは入力しないでください。ウィンドウを閉じると端末データと今回起動したサーバーが片付きます。異常終了などで残った MyDPC の一時端末をすべて破棄する場合は `bun run avd:clean` を使えます。

## 実習を始める

第 2 章では Android Studio、JDK 17、Android SDK、Bun を用意します。コードは自分で書いても、[Agent Skill](.agents/skills/mydpc-lab/SKILL.md) を使ってエージェントと一緒に書いてもかまいません。教材リポジトリの取得は不要です。

```sh
mkdir mydpc
cd mydpc
mkdir -p .agents/skills
curl -fL https://mydpc.vercel.app/mydpc-lab.tar.gz -o mydpc-lab.tar.gz
tar -xzf mydpc-lab.tar.gz -C .agents/skills
cp -n .agents/skills/mydpc-lab/scripts/package.json .
```

エージェントでこのフォルダーを開き、最初の課題を依頼します。

> $mydpc-lab 第 2 章 2.3 の課題 1 を始めよう。まず端末の管理状態を表示する Android アプリを作り、登録前の 2 つの値を予想してから確認したいです。

スキルを認識しない場合は `.agents/skills/mydpc-lab/SKILL.md` を読むように指定してください。実習の `android/` と `server/` はこのフォルダーに自分で作ります。第 3 章でも同じアプリと署名鍵を使います。

**初期化してよい、管理権限のある検証専用機を使ってください。** 初期化するとデータが消えます。サーバーを止めても管理状態と制限は残ります。[制限の解除](https://mydpc.vercel.app/chapter-3.html#policy-reset)と[後片付け](https://mydpc.vercel.app/appendix-a.html#cleanup)まで進めてください。

- 実機で QR 登録する場合は、[2.3 節](https://mydpc.vercel.app/chapter-2.html#setup)の課題 1〜3 を終えてから APK 配信用の 3132 だけを HTTPS で中継します。
- Apple Silicon の Mac では、同じ課題の後に[付録 B](https://mydpc.vercel.app/appendix-b.html)の一時 AVD を使えます。実習ルートで `bun run avd` を実行します。
- 登録後の開発だけ試すなら、課題 1 の後に[2.7 節の ADB 登録](https://mydpc.vercel.app/chapter-2.html#adb-owner)へ進めます。

## 教材を編集する

[本文](guide/pages/)、[レイアウト](guide/layout.html)、[画像・スタイル・検証記録](docs/)、[実習スキル](.agents/skills/mydpc-lab/) を管理しています。[過去の検証記録](docs/verification/README.md)の画面やログは、各自が実装したものと異なる場合があります。

Bun を使い、このリポジトリのルートで実行します。

```sh
bun guide/scripts/build-docs.ts
bun guide/scripts/export-guide.ts
bun test guide/scripts
```

[静的ビルド](guide/scripts/build-docs.ts)は `docs/dist/site/` に教材と `mydpc-lab.tar.gz` を出力します。公開前のスキルを試すには、このファイルを空の実習フォルダーの `.agents/skills/` に展開します。単一 HTML 版は `docs/dist/MyDPC.html` です。章を追加するときはビルドの pages、anchorPage、toc と単一 HTML 版の firstAnchor を更新します。

`main` への push で Vercel が [vercel.json](vercel.json) に従い静的サイトを公開します。
