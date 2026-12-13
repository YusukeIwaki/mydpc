const get = id => document.getElementById(id);
const input = get("base");
const submit = get("issue").querySelector("button");
let request;

function statusText(text, error = false) {
  get("status").textContent = text;
  get("status").classList.toggle("error", error);
}

function reset() {
  request?.abort();
  get("result").hidden = get("raw").hidden = true;
  get("empty").hidden = false;
  get("qr").removeAttribute("src");
  get("save").removeAttribute("href");
  get("payload").textContent = "";
  submit.disabled = false;
  statusText("");
}

function showBuild(data) {
  get("file").textContent = "mydpc.apk　" + data.size.toLocaleString("ja-JP") + " bytes";
  get("component").textContent = data.component;
  get("digest").textContent = data.sha256;
  get("checksum").textContent = data.checksum;
}

input.addEventListener("input", reset);
get("issue").addEventListener("submit", async event => {
  event.preventDefault();
  reset();
  submit.disabled = true;
  request = new AbortController();
  const { signal } = request;
  const timeout = setTimeout(() => {
    if (!signal.aborted) request.abort("timeout");
  }, 30000);
  try {
    statusText("配信先の APK を確認しています…");
    const response = await fetch("/api/qr", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base: input.value }), signal,
    });
    if (response.status === 413) throw new Error("URL が長すぎます。配信元を確認してください。");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    showBuild(data);
    const download = await fetch(data.url, { redirect: "error", cache: "no-store", credentials: "omit",
      referrerPolicy: "no-referrer", signal });
    if (!download.ok) throw new Error("配信先が HTTP " + download.status + " を返しました。中継先は 3132 です。");
    const bytes = await download.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
    if (hex !== data.sha256) throw new Error("APK が一致しません。中継先が古い APK や HTML を返していないか確認してください。");
    if (signal.aborted) return;
    get("qr").src = get("save").href = data.qr;
    get("url").textContent = data.url;
    get("payload").textContent = JSON.stringify(data.payload, null, 2);
    get("result").hidden = get("raw").hidden = false;
    get("empty").hidden = true;
    statusText("照合に成功しました。端末からもこの URL に届くことを確認してください。");
  } catch (error) {
    if (signal.reason === "timeout") statusText("照合に 30 秒以上かかりました。ネットワークを確認してください。", true);
    else if (!signal.aborted) statusText(error instanceof TypeError
      ? "APK を取得できません。Bun、中継先、HTTPS 証明書、リダイレクト、CORS 設定を確認してください。"
      : error.message, true);
  } finally {
    clearTimeout(timeout);
    if (!signal.aborted || signal.reason === "timeout") submit.disabled = false;
  }
});

fetch("/api/build").then(res => res.json()).then(data => {
  showBuild(data);
  if (!input.value) input.value = data.initialBase;
  submit.disabled = false;
  statusText("");
}).catch(() => statusText("APK 情報を取得できません。Bun を起動して再読み込みしてください。", true));
