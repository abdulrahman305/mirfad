"use strict";

const accountUrl = "https://mirfad.me/account";
const frame = document.getElementById("workspace");
const widen = document.getElementById("widen");
document.getElementById("account").addEventListener("click", () => {
  frame.src = accountUrl;
});
document.getElementById("reload").addEventListener("click", () => {
  // Keep authentication within the official MIRFAD origin, with no session access here.
  frame.src = accountUrl;
});
const current = new URL(window.location.href);
if (current.searchParams.get("wide") === "1") {
  widen.hidden = true;
} else {
  widen.addEventListener("click", () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("panel.html?wide=1") });
  });
}
