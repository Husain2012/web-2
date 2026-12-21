"use strict";

const form = document.getElementById("search-form");
const queryInput = document.getElementById("query");
const submitButton = document.getElementById("submit-button");
const statusBox = document.getElementById("status");
const resultsBox = document.getElementById("results");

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
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const address = document.createElement("div");
    address.className = "url";
    address.textContent = result.host;

    const snippet = document.createElement("p");
    snippet.textContent = result.body || "";

    card.append(link, address, snippet);
    resultsBox.append(card);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  statusBox.textContent = "جارٍ البحث...";
  resultsBox.replaceChildren();
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/search?q=" + encodeURIComponent(query));
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "تعذّر إكمال البحث.");
    }

    statusBox.textContent = "نتائج البحث عن: " + query;
    showResults(data.results);
  } catch (error) {
    statusBox.textContent = "تعذّر إكمال البحث";
    showMessage(error.message || "تحقق من اتصال الإنترنت ثم حاول مجددًا.");
  } finally {
    submitButton.disabled = false;
  }
});
