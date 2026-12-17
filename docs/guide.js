// 折りたたんだ補足への直リンクでも本文を表示する。
function openLinkedDetails() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
}
addEventListener("hashchange", openLinkedDetails);
openLinkedDetails();

// 広い画面ではサイドバー、狭い画面ではダイアログに同じ目次を表示する。
const sidebar = document.querySelector(".sidenav");
const toc = sidebar.querySelector(".toc");
const menu = document.querySelector("#toc-menu");
const menuButton = document.querySelector('[aria-controls="toc-menu"]');

menuButton.addEventListener("click", () => {
  menu.append(sidebar);
  menu.showModal();
  menuButton.setAttribute("aria-expanded", "true");
  revealCurrentLink();
});
menu.addEventListener("close", () => {
  document.querySelector(".page").prepend(sidebar);
  menuButton.setAttribute("aria-expanded", "false");
  revealCurrentLink();
});
menu.addEventListener("click", event => {
  if (event.target === menu || event.target.closest("a, button")) menu.close();
});

// 本文のスクロール位置を追い、目次の表示範囲から外れたときだけ現在の項目を見せる。
const localLinks = [...toc.querySelectorAll("a")].filter(a => document.querySelector(a.hash));
let currentLink;
function revealCurrentLink() {
  if (!currentLink || !toc.clientHeight) return;
  const top = currentLink.offsetTop;
  if (top < toc.scrollTop || top + currentLink.offsetHeight > toc.scrollTop + toc.clientHeight) {
    toc.scrollTop = top - toc.clientHeight / 2;
  }
}
function updateChapter() {
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 10;
  const current = bottom ? localLinks.at(-1) :
    localLinks.findLast(a => document.querySelector(a.hash).getBoundingClientRect().top <= 120) || localLinks[0];
  if (current === currentLink) return;
  currentLink?.removeAttribute("aria-current");
  currentLink = current;
  currentLink.setAttribute("aria-current", "location");
  revealCurrentLink();
}
addEventListener("scroll", updateChapter, { passive: true });
addEventListener("resize", () => {
  if (menu.open && !menuButton.offsetWidth) menu.close();
  updateChapter();
  revealCurrentLink();
});
updateChapter();

// 端末の画面とポリシーの説明図を拡大する。
const viewer = document.querySelector("#viewer");
document.querySelectorAll(".screens figure > a, .split > a, .policy-story > a").forEach(a => a.addEventListener("click", event => {
  if (!viewer.showModal || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const image = viewer.querySelector("img");
  image.src = a.querySelector("img").src;
  image.alt = a.querySelector("img").alt;
  viewer.classList.toggle("wide", !!a.closest(".policy-story"));
  viewer.showModal();
  viewer.scrollLeft = 0;
}));
viewer.addEventListener("click", () => viewer.close());

// コードの色分け。言語ごとに、先に書いたパターンが優先される。
const languages = {
  kotlin: [
    [/\/\/.*$/, "c"], [/"(?:[^"\\\n]|\\.)*"/, "s"], [/@[A-Za-z]+/, "a"],
    [/\b(?:val|var|fun|if|else|return|try|catch|null|true|false|class|override|suspend|import|in)\b/, "k"],
    [/\b\d+\b/, "n"],
  ],
  xml: [[/<!--[\s\S]*?-->/, "c"], [/"[^"]*"/, "s"], [/<\/?[\w:.-]+|\/?>/, "t"], [/[\w:.-]+(?==)/, "a"]],
  json: [[/"(?:[^"\\]|\\.)*"(?=\s*:)/, "a"], [/"(?:[^"\\]|\\.)*"/, "s"], [/\b(?:true|false|null)\b/, "k"], [/-?\b\d+\b/, "n"]],
  sh: [
    [/(?:^|(?<=\s))#.*$/, "c"], [/'[^']*'/, "s"], [/"(?:[^"\\]|\\.)*"/, "s"],
    [/\$\{[^}]+\}|\$\w+/, "a"], [/^[\w./-]+(?=\s|$)/, "f"],
  ],
  ts: [
    [/\/\/.*$/, "c"], [/"(?:[^"\\\n]|\\.)*"/, "s"],
    [/\b(?:const|let|await|async|new|return|import|from|export|function)\b/, "k"], [/\b\d+\b/, "n"],
  ],
  http: [[/^(?:GET|POST|PUT|HEAD)\b/, "k"], [/^[\w-]+(?=:)/, "a"]],
};
const escape = text => text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
document.querySelectorAll("code[data-lang]").forEach(code => {
  const rules = languages[code.dataset.lang];
  if (!rules) return;
  const pattern = new RegExp(rules.map(([re]) => `(${re.source})`).join("|"), "gm");
  const text = code.textContent;
  let html = "", last = 0;
  for (const match of text.matchAll(pattern)) {
    if (!match[0]) continue;
    const kind = rules[match.slice(1).findIndex(group => group !== undefined)][1];
    html += escape(text.slice(last, match.index)) + `<span class="tok-${kind}">${escape(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  code.innerHTML = html + escape(text.slice(last));
});

// コピーボタン。
document.querySelectorAll("pre.copy").forEach(block => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn copy-btn";
  button.textContent = "コピー";
  button.addEventListener("click", async () => {
    const code = block.querySelector("code");
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "コピーしました";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = "選択しました";
    }
    setTimeout(() => { button.textContent = "コピー"; }, 1800);
  });
  block.append(button);
});

// 印刷するときは折りたたみを開く。
const closed = new Set();
addEventListener("beforeprint", () => {
  document.querySelectorAll("details:not([open])").forEach(item => { closed.add(item); item.open = true; });
});
addEventListener("afterprint", () => {
  closed.forEach(item => { item.open = false; });
  closed.clear();
});

// 端末や API には接続せず、拡張例で DPC が返す結果を表示する（第 2 章のページだけ）。
const scenario = document.querySelector("#case");
if (scenario) {
const modeErrors = {
  profile: "候補が [2] だけで、店舗用に必要な完全管理がありません。サーバーには照会しません。",
  missing: "候補は [2, 1] ですが、QR の plan が store ではありません。サーバーには照会しません。",
  refused: "候補と用途は合っていますが、サーバーが申請を拒否しました。登録前に中止します。",
  network: "POST /mode が時間切れになりました。申請が有効か分からないので中止します。",
};
const complianceErrors = {
  owner: "active は true ですが owner が false です。完全管理になっていないので、OK は返しません。",
  inactive: "active が false です。QR で指定した管理者が無効なので、OK は返しません。",
};

function showResult(id, state, reason, result) {
  const card = document.getElementById(id);
  card.dataset.state = state;
  card.querySelector("p").textContent = reason;
  card.querySelector(".lozenge").textContent = result;
}

function showDecision() {
  const modeError = modeErrors[scenario.value];
  if (modeError) {
    showResult("mode-output", "stop", modeError, "RESULT_CANCELED");
    showResult("compliance-output", "skip", "1 回目で中止したので、2 回目は呼ばれません。", "呼ばれない");
    return;
  }
  showResult("mode-output", "ok", "候補 [2, 1] に完全管理があり、QR の用途は店舗用。サーバーも完全管理を許可しました。", "RESULT_OK + mode=1");
  if (scenario.value === "denied" || scenario.value === "unavailable") {
    const reason = scenario.value === "denied" ?
      "サーバーが登録を拒否しました。結果はまだ返さず、「もう一度確認」か「実習を中断」を待ちます。" :
      "サーバーに届きませんでした。結果はまだ返さず、通信環境を直してから同じ画面でやり直せます。";
    showResult("compliance-output", "pending", reason, "確認待ち（画面を閉じない）");
    return;
  }
  if (scenario.value === "cancel") {
    showResult("compliance-output", "stop", "利用者が中断を選びました。Android 12 の Google 版では確認画面がもう一度開きました。", "RESULT_CANCELED");
    return;
  }
  const error = complianceErrors[scenario.value];
  showResult("compliance-output", error ? "stop" : "ok",
    error || "owner と active はどちらも true。サーバーで登録が確定しました。",
    error ? "RESULT_CANCELED" : "RESULT_OK");
}
scenario.addEventListener("change", showDecision);
showDecision();
}

// 第 3 章のデモ。フォームの編集中の値、保存したポリシー、適用済みの設定を分ける。
const demo = document.querySelector("#sync-demo");
if (demo) {
  const form = demo.querySelector("form");
  const save = form.querySelector("button");
  const sync = demo.querySelector("#sync-policy");
  const status = demo.querySelector("[role=status]");
  const draftStatus = demo.querySelector("#draft-status");
  const phone = demo.querySelector(".policy-phone");
  const readForm = () => Object.fromEntries(new FormData(form));
  const same = (a, b) => a.camera === b.camera && a.complexity === b.complexity;
  const complexity = { high: "高", medium: "中以上", low: "低以上" };
  let saved = readForm();
  let applied = saved;

  function displaySaved() {
    demo.querySelector("#saved-camera").textContent = saved.camera === "deny" ? "禁止する" : "許可する";
    demo.querySelector("#saved-complexity").textContent = complexity[saved.complexity];
  }

  function displayApplied() {
    phone.dataset.camera = applied.camera;
    demo.querySelector("#applied-camera").textContent = applied.camera === "deny" ? "撮影不可" : "撮影可";
    demo.querySelector("#applied-complexity").textContent = complexity[applied.complexity];
  }

  function showDraft() {
    const dirty = !same(readForm(), saved);
    draftStatus.textContent = dirty ? "未保存の変更あり" : "保存済み";
    draftStatus.classList.toggle("unsaved", dirty);
    if (sync.disabled) return;
    if (dirty) {
      status.textContent = "選択した内容は編集中です。「保存」を押すとサーバーのポリシーが変わります。";
    } else {
      status.textContent = same(saved, applied)
        ? "サーバーと端末の設定は一致しています。"
        : "サーバーに保存しました。店舗の端末には、まだ前の設定が残っています。";
    }
  }

  form.addEventListener("change", showDraft);
  form.addEventListener("submit", event => {
    event.preventDefault();
    saved = readForm();
    displaySaved();
    showDraft();
    if (same(saved, applied)) status.textContent = "保存しました。端末にも同じ設定が適用されています。";
  });

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  sync.addEventListener("click", async () => {
    sync.disabled = save.disabled = true;
    sync.textContent = "同期中…";
    phone.setAttribute("aria-busy", "true");
    status.textContent = "店舗の端末が MDM サーバーに最新のポリシーを問い合わせています…";
    demo.dataset.phase = "fetch";
    await pause(1000);
    demo.dataset.phase = "apply";
    status.textContent = "保存されたポリシーを取得しました。端末に適用しています…";
    await pause(800);
    applied = saved;
    displayApplied();
    delete demo.dataset.phase;
    phone.removeAttribute("aria-busy");
    sync.textContent = "ポリシーを同期";
    sync.disabled = save.disabled = false;
    status.textContent = same(readForm(), saved)
      ? "同期が完了しました。店舗の端末に、サーバーのポリシーが反映されました。"
      : "保存済みのポリシーを同期しました。管理画面で編集中の変更は含まれていません。";
  });

  displaySaved();
  displayApplied();
  showDraft();
  demo.hidden = false;
}

// 第 4 章のモック。端末で確認した状態とサーバーに保存された状態を比較する。
const reportLab = document.querySelector("#report-lab");
if (reportLab) {
  const choice = reportLab.querySelector("select");
  const resend = reportLab.querySelector("[data-resend]");
  const before = "カメラは禁止、パスワードの複雑さは「中」。";
  const after = "カメラは許可、パスワードの複雑さは「高」。";
  const cases = {
    pending: [after, "適用済み", "設定は両方とも変わりました。通信が切れたため、本社には 9 時の状態が表示されています。"],
    success: [after, "適用済み", "本社でも両方の設定が反映されたことを確認できます。"],
    invalid: [before, "データ不正", "端末は適用を中止しました。以前の設定が残っていることを読み戻して確認できた例です。"],
    server: [before, "取得失敗（503）", "この例では取得用の API だけが停止しています。ステータスの更新は可能です。"],
    rejected: ["カメラは許可、パスワードの複雑さは不明。", "一部のみ適用", "パスワードの設定を拒否され、現在の値も読み戻せませんでした。4.3 節でこの状態を JSON にしてみます。"],
    offline: [before, "取得失敗（圏外）", "ポリシーの取得も、サーバーのステータス更新もできません。"],
  };
  function displayReport(resent = false) {
    const [settings, result, reason] = cases[choice.value];
    const pending = !resent && ["pending", "offline"].includes(choice.value);
    const state = result === "適用済み" ? "ok" : "stop";
    function show(side, status, text, label) {
      const card = reportLab.querySelector(`[data-side="${side}"]`);
      card.dataset.state = status;
      card.querySelector("p").textContent = text;
      card.querySelector(".lozenge").textContent = label;
    }
    show("store", state, settings, result);
    if (pending) {
      show("office", "pending", before, "最終更新 09:00");
    } else {
      show("office", state, settings, (resent ? "最終更新 10:05　" : "最終更新 10:00　") + result);
    }
    reportLab.querySelector("[data-explanation]").textContent = resent
      ? "10 時 5 分にステータスを更新しました。" + (choice.value === "offline"
        ? "設定を変更するには、改めてポリシーを取得します。"
        : "端末への設定はすでに完了していたので、再適用はしていません。")
      : reason;
    resend.hidden = !pending;
  }
  choice.addEventListener("change", () => displayReport());
  resend.addEventListener("click", () => displayReport(true));
  displayReport();
  reportLab.hidden = false;
}
