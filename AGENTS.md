# MyDPC 教材の編集方針

このリポジトリは Astro + MDX の日本語教材です。章を追加・編集するときは、[README の執筆例](README.md#教材を編集する)と [第1章](src/content/chapter-1.mdx)を参照してください。

## 本文は Markdown、共通の見せ方はコンポーネント

- 1 ページを `src/content/*.mdx` の 1 ファイルで管理します。章名と章番号は frontmatter の `title` と `number` に書き、本文は導入文から始めます。`##` から節番号とサイドメニューが生成されます。見出しに番号や装飾用の HTML を書きません。
- 段落、見出し、強調、リンク、箇条書き、表、コード例は Markdown で書きます。通常の表は自動的に横スクロール対応になります。コピー可能なコード例には言語名の後に `copy title="policy.json"` を付けます。
- 注意書きは `Callout`、折りたたみは `Expand`、手順は `Steps` と番号付きリスト、画面例は `Screens` と `Screenshot`、画像と本文の並置は `Beside`、状態表示は `Badge` を使います。共通部品は `src/pages/[...slug].astro` で登録済みです。
- 繰り返す構造は `src/components/` の Astro コンポーネントにまとめます。見た目は `docs/style.css` の Atlassian デザイントークンと既存の共通スタイルに合わせます。章ごとの装飾用タグ、インラインスタイル、同じ用途の部品の重複を避けます。

## 図は本文の該当箇所で編集できるようにする

- 枠なしの `Figure` は下部中央に説明を、枠ありの `FigureFrame` は上部左に太字の見出しを表示します。どちらも `ref` に図番号、`caption` にプレーンテキストを渡します。「図 1-2」や `**`、場所別の `class` は付けません。参照には `[図 1-2](#fig-1-2)` を使います。
- 静的な図は、図ごとに専用ファイルを作らず、共通の枠の中に HTML・SVG を直接書きます。図固有の配置は内側の要素で調整します。SVG には内容が分かる名前を付け、横長の図は狭い画面でも読めるようにします。

```mdx
<FigureFrame ref="1-2" caption="カメラの禁止が効くまで">
  <svg viewBox="0 0 320 48" role="img" aria-label="DPC が Android に設定を依頼する">
    <text x="12" y="30">DPC → Android</text>
  </svg>
</FigureFrame>
```

- 登録手順の `EnrollmentSequence` や操作デモのように独立した構造や動作を持つものは、章で import する専用コンポーネントとして扱います。手順に図番号は付けません。
- 同じものを描くときは図とデモの間でもスタイルを共有します。例えばスマートフォンは第3章の `.policy-phone` と `.sync-phone` に共通の縦長の外枠を使います。

## 変更後の確認

- 公開済みの URL と節へのリンクを保ちます。見出しを変えるときは `src/lib/legacy-headings.json` の対応も確認します。
- ルートで `bun run test` を実行します。表示を変更した場合は `bun run dev` で PC 幅とスマホ幅を確認し、影響する操作デモや画像拡大も試します。
- `.agents/skills/mydpc-lab/` は受講者に配布する実習用スキルです。教材の執筆ルールはこのファイルにまとめます。
