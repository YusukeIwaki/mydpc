// 公開サイトからは手順の章に、ローカルのガイドからは QR 作成画面に進む。
if (location.protocol === "file:" || ["127.0.0.1", "localhost"].includes(location.hostname)) {
  document.querySelector("header .lab-link").href = document.querySelector("#setup .lab-link").href;
}

// 目次：いま読んでいる章を選択状態にする。
const links = [...document.querySelectorAll(".toc a")];
function updateChapter() {
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 10;
  const current = bottom ? links.at(-1) :
    links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top <= 120).at(-1);
  links.forEach(a => {
    a.classList.toggle("active", a === current);
    if (a === current) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
addEventListener("scroll", updateChapter, { passive: true });
addEventListener("resize", updateChapter);
updateChapter();

// 端末の画面を拡大する。
const viewer = document.querySelector("#viewer");
document.querySelectorAll(".screens figure > a, .split > a").forEach(a => a.addEventListener("click", event => {
  if (!viewer.showModal || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const image = viewer.querySelector("img");
  image.src = a.querySelector("img").src;
  image.alt = a.querySelector("img").alt;
  viewer.showModal();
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
  http: [[/^(?:GET|POST|HEAD)\b/, "k"], [/^[\w-]+(?=:)/, "a"]],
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

// 端末や API には接続せず、拡張例で DPC が返す結果を表示する。
const scenario = document.querySelector("#case");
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
