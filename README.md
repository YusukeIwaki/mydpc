# MyDPC

[自作 DPC で学ぶ Android MDM 入門](https://mydpc.vercel.app/) は、会社から貸し出すスマートフォンを例に、端末管理の仕組みを学ぶ教材です。空のフォルダーから始め、Android の管理アプリと配信サーバーを自分で作ります。

| 章 | 実習 |
| --- | --- |
| [第 1 章](https://mydpc.vercel.app/chapter-1.html) | アプリの権限と端末の管理権限の違いを考えます。準備は不要です。 |
| [第 2 章](https://mydpc.vercel.app/chapter-2.html#setup) | Kotlin で DPC、Bun で APK 配信サーバーと QR 作成ツールを作り、Device Owner として登録します。 |
| [第 3 章](https://mydpc.vercel.app/chapter-3.html) | ポリシー配信 API と同期ボタンを追加し、`server/policy.json` を直接編集してカメラの禁止と解除を試します。 |
| [第 4 章](https://mydpc.vercel.app/chapter-4.html#reporting) | 端末で読み戻した値を Bun に報告します。通信が切れたら、設定を変えずに報告だけを再送します。 |
| [第 5 章](https://mydpc.vercel.app/chapter-5.html#push) | 利用ポリシーをリビジョンと一緒に届けます。手動同期の後に古い通知が届いても、設定が戻らないことを確かめます。 |
| [第 6 章](https://mydpc.vercel.app/chapter-6.html#apps) | 本社から必須アプリ一覧を送り、店舗の端末に触れずに在庫アプリをインストール、更新します。 |
| [第 7 章](https://mydpc.vercel.app/chapter-7.html#kiosk) | 在庫アプリだけを使えるように端末を固定し、PC から ADB で解除します。 |
| [第 8 章](https://mydpc.vercel.app/chapter-8.html#self-update) | 在庫アプリを開いたまま、MyDPC 自身を更新します。新版から本社へ届いた報告と端末の版を照合します。 |

## 教材をローカルで読む

Node.js 24 と Bun を用意してリポジトリのルートで実行します。初回と依存関係の変更時に `bun install` が必要です。

```sh
bun install --frozen-lockfile
bun run dev
```

起動時に表示される URL（通常は [http://localhost:4321/](http://localhost:4321/)）を開きます。本文を保存するとプレビューに反映されます。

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

スキルを認識しない場合は `.agents/skills/mydpc-lab/SKILL.md` を読むように指定してください。実習の `android/` と `server/` はこのフォルダーに自分で作ります。第 8 章まで同じアプリと署名鍵を使います。第 5 章以降は一時 AVD で進めます。第 6 章と第 8 章では、S3 互換の RustFS を Docker で起動し、Bun が発行する署名付き URL から APK を取得します。第 5、6、8 章で実際のプッシュを試すには、検証用 Firebase プロジェクト、Google Cloud CLI、curlも用意します。

**初期化してよい、管理権限のある検証専用機を使ってください。** 初期化するとデータが消えます。サーバーを止めても管理状態と制限は残ります。[制限の解除](https://mydpc.vercel.app/chapter-3.html#policy-reset)と[後片付け](https://mydpc.vercel.app/appendix-a.html#cleanup)まで進めてください。

- 実機で QR 登録する場合は、[2.3 節](https://mydpc.vercel.app/chapter-2.html#setup)の課題 1〜3 を終えてから APK 配信用の 3132 だけを HTTPS で中継します。
- Apple Silicon の Mac では、同じ課題の後に[付録 B](https://mydpc.vercel.app/appendix-b.html)の一時 AVD を使えます。実習ルートで `bun run avd` を実行します。
- 登録後の開発だけ試すなら、課題 1 の後に[2.7 節の ADB 登録](https://mydpc.vercel.app/chapter-2.html#adb-owner)へ進めます。

## 教材を編集する

Astro と MDX を使っています。[src/content/](src/content/) の 1 ファイルが 1 ページです。文章、リスト、表、コード例は Markdown で書き、図解や操作デモは [Astro コンポーネント](src/components/) を読み込んで配置します。[第 3 章](src/content/chapter-3.mdx)に例があります。

### 章を追加する

たとえば `src/content/chapter-9.mdx` を次のように作ると、`/chapter-9.html` が生成されます。

```mdx
---
title: "アプリを配布する"
description: "管理下の端末にアプリを配布します。"
order: 85
number: "9"
anchor: "distribution"
---

この章では、店舗の端末に業務アプリを配布します。

## 配布の流れ

まず、配布先と配布するアプリを決めます。

| 項目 | 例 |
| --- | --- |
| 配布先 | 店舗 A |
| アプリ | 在庫管理 |

<Callout title="実習の準備">

第 2 章で登録した検証端末を使います。

</Callout>
```

章のタイトルと番号はファイル先頭の設定から、節番号とサイドメニューは本文の `##` 見出しから生成されます。上の例では「9.1 配布の流れ」へのリンクが `chapter-9.html#distribution-1` になります。

- `order` の昇順でサイドメニューと前後のリンクが並びます。第 8 章は 80、「実習の確認ポイント」は 90 です。長い章名は `label`（サイドメニュー）と `nav`（前後のリンク）で短縮できます。
- `anchor` は章ごとに異なる英数字とハイフンで指定します。公開済みの見出しを変更するときは [旧 URL の対応表](src/lib/legacy-headings.json)に該当する見出しがあれば、キーも変更してリンク先を保ってください。
- [トップページ](src/content/index.mdx)の章紹介と[実習の確認ポイント](src/content/roadmap.mdx)も更新します。

### 本文で使える部品

通常の表は Markdown で書くと、狭い画面では横にスクロールできます。コードブロックの言語名に続けて `copy title="policy.json"` と書くと、コピーボタンとファイル名が表示されます。

注意書きの `Callout`、折りたたみの `Expand`、手順リストの `Steps`、画面例の `Screens` と `Screenshot`、画像と本文を並べる `Beside`、状態表示の `Badge` はそのまま使えます。操作デモや登録手順など、独立した部品は使う MDX の先頭で import します。

### 図を入れる

`Figure` は図の下にキャプションを中央揃えで表示し、`FigureFrame` は枠の上部に左揃えの太字で表示します。どちらも import は不要です。図の中身は MDX に HTML や SVG で直接書けます。

```mdx
<FigureFrame ref="5-1" caption="アプリの配布経路">
  <svg viewBox="0 0 320 48" role="img" aria-label="サーバーから端末にアプリを配布">
    <text x="16" y="30">配信サーバー → 店舗の端末</text>
  </svg>
</FigureFrame>
```

`ref` が図番号になり、本文から `[図 5-1](#fig-5-1)` でリンクできます。`caption` には装飾のない本文だけを書きます。

共通の外枠は [GuideLayout.astro](src/layouts/GuideLayout.astro)、画像や CSS、ブラウザー用 JavaScript は [docs/](docs/) にあります。[過去の検証記録](docs/verification/README.md)の画面やログは、各自が実装したものと異なる場合があります。

### 公開前の確認

```sh
bun run test
bun run preview
```

`bun run test` は静的サイトをビルドしてから、リンク先や実習スキルなどを検証します。ビルドだけ行う場合は `bun run build` を使います。公開前の[実習スキル](.agents/skills/mydpc-lab/)を試すには、`dist/mydpc-lab.tar.gz` を空の実習フォルダーの `.agents/skills/` に展開します。

`main` への push で Vercel が [vercel.json](vercel.json) に従い `dist/` の静的サイトを公開します。
