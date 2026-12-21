"use strict";

const form = document.getElementById("search-form");
const queryInput = document.getElementById("query");
const submitButton = document.getElementById("submit-button");
const statusBox = document.getElementById("status");
const resultsBox = document.getElementById("results");
const workspaceTabs = document.getElementById("workspace-tabs");
const siteViewer = document.getElementById("site-viewer");
const siteFrame = document.getElementById("site-frame");
const viewerTitle = document.getElementById("viewer-title");
const backToResults = document.getElementById("back-to-results");

let nextTabId = 2;
let activeTabId = 1;
const tabs = [{
  id: 1,
  title: "بحث جديد",
  query: "",
  results: null,
  currentUrl: "",
  currentTitle: "",
}];

function getActiveTab() {
  return tabs.find((tab) => tab.id === activeTabId);
}

function renderTabs() {
  workspaceTabs.replaceChildren();

  for (const tab of tabs) {
    const item = document.createElement("div");
    item.className = "workspace-tab";
    if (tab.id === activeTabId) item.classList.add("active");

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "workspace-tab-select";
    selectButton.textContent = tab.title;
    selectButton.setAttribute("aria-current", tab.id === activeTabId ? "page" : "false");
    selectButton.addEventListener("click", () => {
      activeTabId = tab.id;
      renderTabs();
      renderActiveTab();
    });
    item.append(selectButton);

    if (tabs.length > 1) {
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "workspace-tab-close";
      closeButton.textContent = "×";
      closeButton.setAttribute("aria-label", "إغلاق " + tab.title);
      closeButton.addEventListener("click", () => closeTab(tab.id));
      item.append(closeButton);
    }

    workspaceTabs.append(item);
  }

  const newTabButton = document.createElement("button");
  newTabButton.type = "button";
  newTabButton.className = "new-workspace-tab";
  newTabButton.textContent = "+ تبويب جديد";
  newTabButton.addEventListener("click", createTab);
  workspaceTabs.append(newTabButton);
}

function createTab() {
  const tab = {
    id: nextTabId++,
    title: "بحث جديد",
    query: "",
    results: null,
    currentUrl: "",
    currentTitle: "",
  };
  tabs.push(tab);
  activeTabId = tab.id;
  renderTabs();
  renderActiveTab();
  queryInput.focus();
}

function closeTab(tabId) {
  if (tabs.length < 2) return;
  const closedIndex = tabs.findIndex((tab) => tab.id === tabId);
  if (closedIndex < 0) return;

  tabs.splice(closedIndex, 1);
  if (activeTabId === tabId) {
    activeTabId = tabs[Math.min(closedIndex, tabs.length - 1)].id;
  }
  renderTabs();
  renderActiveTab();
}

function renderActiveTab() {
  const tab = getActiveTab();
  queryInput.value = tab.query;

  if (tab.currentUrl) {
    siteFrame.src = tab.currentUrl;
    viewerTitle.textContent = tab.currentTitle;
    siteViewer.hidden = false;
    resultsBox.hidden = true;
    statusBox.textContent = "عرض الموقع داخل تبويب NOVA";
    return;
  }

  siteFrame.src = "about:blank";
  siteViewer.hidden = true;
  resultsBox.hidden = false;
  if (tab.results === null) {
    resultsBox.replaceChildren();
    statusBox.textContent = tab.query ? "جارٍ البحث..." : "";
  } else {
    showResults(tab.results);
    statusBox.textContent = "نتائج البحث عن: " + tab.query;
  }
}

function showMessage(message) {
  const box = document.createElement("div");
  box.className = "empty";
  box.textContent = message;
  resultsBox.replaceChildren(box);
}

function showResults(results) {
  resultsBox.replaceChildren();
  if (!results.length) {
    showMessage("لم نعثر على نتائج. جرّب عبارة أخرى.");
    return;
  }

  for (const result of results) {
    const card = document.createElement("article");
    card.className = "result";

    const link = document.createElement("a");
    link.textContent = result.title || "بدون عنوان";
    link.href = result.url;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openSiteInViewer(result.url, result.title || result.host);
    });

    const address = document.createElement("div");
    address.className = "url";
    address.textContent = result.host;

    const snippet = document.createElement("p");
    snippet.textContent = result.body || "";

    card.append(link, address, snippet);
    resultsBox.append(card);
  }
}

function openSiteInViewer(address, title) {
  let destination;
  try {
    destination = new URL(address);
  } catch {
    return;
  }
  if (!["http:", "https:"].includes(destination.protocol)) return;

  const tab = getActiveTab();
  tab.currentUrl = destination.href;
  tab.currentTitle = title;
  renderActiveTab();
}

backToResults.addEventListener("click", () => {
  const tab = getActiveTab();
  tab.currentUrl = "";
  renderActiveTab();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  const tab = getActiveTab();
  tab.query = query;
  tab.title = query.slice(0, 24);
  tab.results = null;
  tab.currentUrl = "";
  tab.currentTitle = "";
  renderTabs();

  statusBox.textContent = "جارٍ البحث...";
  siteFrame.src = "about:blank";
  siteViewer.hidden = true;
  resultsBox.hidden = false;
  resultsBox.replaceChildren();
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/search?q=" + encodeURIComponent(query));
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "تعذّر إكمال البحث.");
    }

    tab.results = data.results;
    if (activeTabId === tab.id) renderActiveTab();
  } catch (error) {
    tab.results = [];
    if (activeTabId === tab.id) {
      statusBox.textContent = "تعذّر إكمال البحث";
      showMessage(error.message || "تحقق من اتصال الإنترنت ثم حاول مجددًا.");
    }
  } finally {
    submitButton.disabled = false;
  }
});

renderTabs();
renderActiveTab();
