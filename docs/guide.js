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

// 端末の画面と図の画像を拡大する。
const viewer = document.querySelector("#viewer");
document.querySelectorAll(".screens figure > a, .split > a, .fig > a:has(> img)").forEach(a => a.addEventListener("click", event => {
  if (!viewer.showModal || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const image = viewer.querySelector("img");
  image.src = a.querySelector("img").src;
  image.alt = a.querySelector("img").alt;
  viewer.classList.toggle("wide", !!a.closest(".fig"));
  viewer.showModal();
  viewer.scrollLeft = 0;
}));
viewer.addEventListener("click", () => viewer.close());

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
