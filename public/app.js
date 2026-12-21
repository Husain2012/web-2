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
const toggleFullscreenButton = document.getElementById("toggle-fullscreen");
const viewerMessage = document.getElementById("viewer-message");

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
  queryInput.value = tab.currentUrl || tab.query;

  if (tab.currentUrl) {
    const embeddedPage = getEmbeddedPage(tab.currentUrl);
    document.body.classList.add("site-open");
    viewerTitle.textContent = tab.currentTitle;
    siteViewer.hidden = false;
    resultsBox.hidden = true;
    statusBox.textContent = "عرض الموقع داخل تبويب NOVA";
    if (embeddedPage.message) {
      siteFrame.hidden = true;
      viewerMessage.textContent = embeddedPage.message;
      viewerMessage.hidden = false;
    } else {
      viewerMessage.hidden = true;
      siteFrame.hidden = false;
      siteFrame.src = embeddedPage.url;
    }
    return;
  }

  document.body.classList.remove("site-open");
  setViewerFullscreen(false);
  siteFrame.src = "about:blank";
  siteViewer.hidden = true;
  viewerMessage.hidden = true;
  siteFrame.hidden = false;
  resultsBox.hidden = false;
  if (tab.results === null) {
    resultsBox.replaceChildren();
    statusBox.textContent = tab.query ? "جارٍ البحث..." : "";
  } else {
    showResults(tab.results);
    statusBox.textContent = "نتائج البحث عن: " + tab.query;
  }
}

function getEmbeddedPage(address) {
  const destination = new URL(address);
  const hostname = destination.hostname.toLowerCase().replace(/^www\./, "");
  const isYouTube = hostname.endsWith(".youtube.com")
    || hostname === "youtube.com"
    || hostname === "youtu.be";
  if (!isYouTube) return { url: destination.href };

  let videoId = "";
  if (hostname === "youtu.be") {
    videoId = destination.pathname.split("/").filter(Boolean)[0] || "";
  } else if (destination.pathname === "/watch") {
    videoId = destination.searchParams.get("v") || "";
  } else {
    const match = destination.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
    videoId = match ? match[1] : "";
  }

  if (/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    return { url: "https://www.youtube-nocookie.com/embed/" + videoId };
  }
  return {
    message: "يوتيوب يمنع عرض صفحته الرئيسية داخل إطار NOVA. روابط الفيديو المباشرة يمكن عرضها كمشغل مضمّن.",
  };
}

function setViewerFullscreen(enabled) {
  siteViewer.classList.toggle("fullscreen", enabled);
  document.body.classList.toggle("viewer-fullscreen", enabled);
  toggleFullscreenButton.textContent = enabled ? "تصغير الشاشة" : "تكبير الشاشة";
  toggleFullscreenButton.setAttribute("aria-expanded", String(enabled));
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

function getDirectUrl(value) {
  const input = value.trim();
  if (!input) return null;

  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(input) || /^https?:/i.test(input);
  if (hasScheme) {
    try {
      const destination = new URL(input);
      return ["http:", "https:"].includes(destination.protocol) ? destination : null;
    } catch {
      return null;
    }
  }

  const looksLikeAddress = /^(?:localhost|(?:[a-z\d-]+\.)+[a-z]{2,}|\d{1,3}(?:\.\d{1,3}){3}|\[[\da-f:]+\]|[a-z\d-]+:\d{1,5})(?::\d{1,5})?(?:[/?#].*)?$/i;
  if (!looksLikeAddress.test(input)) return null;

  const host = input.split(/[/?#]/, 1)[0].replace(/:\d+$/, "").toLowerCase();
  const isLocalAddress = host === "localhost"
    || host.endsWith(".local")
    || host.endsWith(".lan")
    || host.endsWith(".test")
    || host.startsWith("[")
    || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
    || /:\d+$/.test(input.split(/[/?#]/, 1)[0]);
  try {
    return new URL((isLocalAddress ? "http://" : "https://") + input);
  } catch {
    return null;
  }
}

backToResults.addEventListener("click", () => {
  const tab = getActiveTab();
  if (tab.results === null) {
    tab.query = "";
    tab.title = "بحث جديد";
    renderTabs();
  }
  tab.currentUrl = "";
  renderActiveTab();
});

toggleFullscreenButton.addEventListener("click", () => {
  setViewerFullscreen(!siteViewer.classList.contains("fullscreen"));
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  const tab = getActiveTab();
  const directUrl = getDirectUrl(query);
  if (directUrl) {
    tab.query = "";
    tab.results = null;
    tab.title = directUrl.hostname;
    tab.currentUrl = directUrl.href;
    tab.currentTitle = directUrl.hostname;
    renderTabs();
    renderActiveTab();
    return;
  }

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
