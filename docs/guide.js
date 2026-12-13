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
