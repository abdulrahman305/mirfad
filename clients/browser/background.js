"use strict";

function openFromToolbar() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}
chrome.runtime.onInstalled.addListener(openFromToolbar);
chrome.runtime.onStartup.addListener(openFromToolbar);
openFromToolbar();
