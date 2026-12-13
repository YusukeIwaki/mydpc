document.documentElement.classList.add("js");
// 公開サイトからは起動手順に、ローカルの教材からは QR 作成画面に進む。
if (location.protocol === "file:" || ["127.0.0.1", "localhost"].includes(location.hostname)) {
  document.querySelector("header .lab-link").href = document.querySelector("#setup .lab-link").href;
}

const steps = document.querySelectorAll(".track button");
const panels = document.querySelectorAll(".trackdetail > div");
function selectStep(index) {
  steps.forEach((step, i) => {
    step.setAttribute("aria-pressed", String(i === index));
    panels[i].hidden = i !== index;
  });
}
steps.forEach((step, i) => step.addEventListener("click", () => selectStep(i)));
selectStep(0);

const links = [...document.querySelectorAll(".toc a")];
const progress = document.querySelector("#progress");
function updateChapter() {
  const full = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(full, 1))})`;
  const current = scrollY >= full - 10 ? links.at(-1) :
    links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top <= 145).at(-1);
  links.forEach(a => {
    a.classList.toggle("active", a === current);
    if (a === current) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
addEventListener("scroll", updateChapter, { passive: true });
addEventListener("resize", updateChapter);
updateChapter();

const viewer = document.querySelector("#viewer");
document.querySelectorAll('.screens a, .proof a').forEach(a => a.addEventListener("click", event => {
  if (!viewer.showModal || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const image = viewer.querySelector("img");
  image.src = a.querySelector("img").src;
  image.alt = a.querySelector("img").alt;
  viewer.showModal();
}));
viewer.addEventListener("click", () => viewer.close());

document.querySelectorAll("pre.copy").forEach(block => {
  const button = document.createElement("button");
  button.textContent = "コピー";
  button.addEventListener("click", async () => {
    const code = block.querySelector("code");
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "コピーしました";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      button.textContent = "選択中";
    }
    setTimeout(() => { button.textContent = "コピー"; }, 1800);
  });
  block.append(button);
});

const closed = new Set();
addEventListener("beforeprint", () => {
  document.querySelectorAll("details:not([open])").forEach(item => { closed.add(item); item.open = true; });
});
addEventListener("afterprint", () => {
  closed.forEach(item => { item.open = false; });
  closed.clear();
});

// 端末や API には接続せず、教材の拡張例で DPC が返す結果を表示する。
const scenario = document.querySelector("#case");
const modeErrors = {
  profile: "候補は [2] だけです。店舗用に必要な完全管理がないため、照会しません。",
  missing: "候補は [2, 1] ですが、QR の plan が store と一致しないため、照会しません。",
  refused: "候補と用途は合いますが、POST /mode が 403 でした。申請は拒否されました。",
  network: "POST /mode が時間切れです。申請の有効性を確認できないため、今回は中止します。",
};
const complianceErrors = {
  owner: "active は true でも、owner が false です。完全管理を確認できないため、確定を依頼しません。",
  inactive: "active が false です。QR で指定した管理者が無効なため、確定を依頼しません。",
};

function showResult(id, state, reason, result) {
  const card = document.getElementById(id);
  card.dataset.state = state;
  card.querySelector("p").textContent = reason;
  card.querySelector("code").textContent = result;
}

function showDecision() {
  const modeError = modeErrors[scenario.value];
  if (modeError) {
    showResult("mode-output", "stop", modeError, "RESULT_CANCELED");
    showResult("compliance-output", "skip", "1 回目で中止したため、登録後の確認には進みません。", "呼び出しなし");
    return;
  }
  showResult("mode-output", "ok", "候補は [2, 1]、QR の用途は店舗用。POST /mode が 200 で fully_managed を返しました。", "RESULT_OK ＋ mode = 1");
  if (scenario.value === "denied" || scenario.value === "unavailable") {
    const reason = scenario.value === "denied" ?
      "POST /complete が 403 でした。拒否されたことを表示し、管理者の承認後に再確認できるようにします。" :
      "通信できず、登録を確定できません。通信環境を確認してから、同じ画面でやり直せます。";
    showResult("compliance-output", "pending", reason, "確認待ち（画面を閉じない）");
    return;
  }
  if (scenario.value === "cancel") {
    showResult("compliance-output", "stop", "利用者が中断を選びました。Android 12 の Google 版では確認画面が再び開き、Android 16 の検証用アプリでは未確定のまま中断しました。", "RESULT_CANCELED");
    return;
  }
  const error = complianceErrors[scenario.value];
  showResult("compliance-output", error ? "stop" : "ok",
    error || "owner と active は true。QR の登録番号を添えた POST /complete が 204 で成功しました。",
    error ? "RESULT_CANCELED" : "RESULT_OK");
}
scenario.addEventListener("change", showDecision);
showDecision();
