const STORAGE_KEY = "askwise-faqs-v1";

const faqList = document.querySelector("#faq-list");
const faqCount = document.querySelector("#faq-count");
const messageInput = document.querySelector("#message-input");
const messages = document.querySelector("#chat-messages");
const chatScroll = document.querySelector("#chat-scroll");
const suggestions = document.querySelector("#suggestions");
const faqDialog = document.querySelector("#faq-dialog");
const faqForm = document.querySelector("#faq-form");
const faqError = document.querySelector("#faq-error");

let faqs = loadFaqs();

function loadFaqs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.some((faq) =>
      typeof faq.id !== "string" ||
      typeof faq.question !== "string" ||
      typeof faq.answer !== "string"
    )) {
      throw new Error("Saved FAQ data has an invalid format.");
    }
    return parsed;
  } catch (error) {
    console.error("Could not load saved FAQs:", error);
    return [];
  }
}

function saveFaqs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(faqs));
    return true;
  } catch (error) {
    console.error("Could not save FAQs:", error);
    faqError.textContent = "Could not save changes in this browser. Check available storage and try again.";
    return false;
  }
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function addMessage(text, sender, caption = "") {
  const row = document.createElement("div");
  row.className = `message-row ${sender}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = sender === "user" ? "You" : "✳";

  const body = document.createElement("div");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  body.append(bubble);
  if (caption) {
    const captionElement = document.createElement("p");
    captionElement.className = "match-caption";
    captionElement.textContent = caption;
    body.append(captionElement);
  }
  row.append(avatar, body);
  messages.append(row);
  chatScroll.scrollTop = chatScroll.scrollHeight;
  return row;
}

function addWelcome() {
  const section = document.createElement("section");
  section.className = "welcome";
  const date = document.createElement("p");
  date.className = "welcome-date";
  date.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "long", day: "numeric"
  }).format(new Date());
  const card = document.createElement("div");
  card.className = "welcome-card";
  const avatar = document.createElement("div");
  avatar.className = "welcome-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "✳";
  const copy = document.createElement("div");
  copy.className = "welcome-copy";
  const heading = document.createElement("h3");
  heading.textContent = "Hey there! What can I help you with?";
  const paragraph = document.createElement("p");
  paragraph.textContent = "Ask a question to search English Wikipedia live. I'll show article excerpts with links to their sources. For current or important facts, check the references in those articles.";
  copy.append(heading, paragraph);
  card.append(avatar, copy);
  section.append(date, card);
  messages.append(section);
}

function renderFaqs() {
  faqList.replaceChildren();
  faqCount.textContent = String(faqs.length);
  if (!faqs.length) {
    const empty = document.createElement("li");
    empty.className = "empty-library";
    empty.textContent = "Your library is empty. Add an FAQ to get started.";
    faqList.append(empty);
  }
  for (const faq of faqs) {
    const item = document.createElement("li");
    item.className = "faq-item";
    const icon = document.createElement("span");
    icon.className = "faq-item-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "✳";
    const text = document.createElement("span");
    text.className = "faq-item-text";
    text.textContent = faq.question;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-faq";
    remove.setAttribute("aria-label", `Remove FAQ: ${faq.question}`);
    remove.title = "Remove FAQ";
    remove.textContent = "×";
    remove.addEventListener("click", () => removeFaq(faq.id));
    item.append(icon, text, remove);
    faqList.append(item);
  }
  renderSuggestions();
}

function renderSuggestions() {
  suggestions.replaceChildren();
  for (const faq of faqs.slice(0, 3)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.textContent = faq.question;
    button.addEventListener("click", () => askQuestion(faq.question));
    suggestions.append(button);
  }
}

function removeFaq(id) {
  const previous = faqs;
  faqs = faqs.filter((faq) => faq.id !== id);
  if (!saveFaqs()) {
    faqs = previous;
    return;
  }
  renderFaqs();
}

function askQuestion(question) {
  const cleanedQuestion = question.trim();
  if (!cleanedQuestion) return;
  addMessage(cleanedQuestion, "user");
  messageInput.value = "";

  const thinking = document.createElement("div");
  thinking.className = "message-row";
  thinking.setAttribute("aria-label", "Searching live sources");
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "✳";
  const indicator = document.createElement("div");
  indicator.className = "bubble typing-indicator";
  indicator.innerHTML = "<span></span><span></span><span></span>";
  thinking.append(avatar, indicator);
  messages.append(thinking);
  chatScroll.scrollTop = chatScroll.scrollHeight;

  searchLiveSources(cleanedQuestion)
    .then((results) => {
      thinking.remove();
      renderLiveResults(cleanedQuestion, results);
    })
    .catch((error) => {
      console.error("Live Wikipedia search failed:", error);
      thinking.remove();
      addMessage("Live search is unavailable right now. Check your internet connection and try again. I won't guess an answer.", "assistant");
    });
}

async function searchLiveSources(question) {
  const url = new URL("https://api.wikimedia.org/core/v1/wikipedia/en/search/page");
  url.searchParams.set("q", question);
  url.searchParams.set("limit", "3");

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Wikipedia search returned ${response.status}.`);
    const data = await response.json();
    if (!Array.isArray(data.pages)) throw new Error("Wikipedia returned an unexpected response.");
    return data.pages.filter((page) =>
      typeof page.key === "string" &&
      typeof page.title === "string" &&
      typeof page.excerpt === "string"
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

function renderLiveResults(question, results) {
  if (!results.length) {
    addMessage("I couldn't find a matching English Wikipedia article. Try rephrasing your question. I don't have a verified answer to provide.", "assistant", "Live search · English Wikipedia");
    return;
  }

  const row = document.createElement("div");
  row.className = "message-row assistant";
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "✳";

  const body = document.createElement("div");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = `Live search results for “${question}”. These are sourced excerpts, not an independently verified answer. Check the article references for primary sources and confirm time-sensitive details.`;
  body.append(bubble);

  const sources = document.createElement("div");
  sources.className = "source-list";
  for (const result of results) {
    const card = document.createElement("article");
    card.className = "source-card";

    const title = document.createElement("h3");
    title.className = "source-title";
    title.textContent = result.title;

    const description = document.createElement("p");
    description.className = "source-description";
    description.textContent = result.description || "English Wikipedia article";

    const excerpt = document.createElement("p");
    excerpt.className = "source-excerpt";
    excerpt.textContent = new DOMParser()
      .parseFromString(result.excerpt, "text/html")
      .body.textContent.trim();

    const link = document.createElement("a");
    link.className = "source-link";
    link.href = `https://en.wikipedia.org/wiki/${encodeURIComponent(result.key)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open source ↗";

    card.append(title, description, excerpt, link);
    sources.append(card);
  }
  body.append(sources);

  const caption = document.createElement("p");
  caption.className = "match-caption";
  caption.textContent = `Live search · English Wikipedia · ${new Date().toLocaleTimeString()}`;
  body.append(caption);
  row.append(avatar, body);
  messages.append(row);
  chatScroll.scrollTop = chatScroll.scrollHeight;
}

document.querySelector("#chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  askQuestion(messageInput.value);
});

document.querySelector("#clear-chat").addEventListener("click", () => {
  messages.replaceChildren();
  addWelcome();
  messageInput.focus();
});

document.querySelector("#open-faq-form").addEventListener("click", () => {
  faqForm.reset();
  faqError.textContent = "";
  faqDialog.showModal();
  document.querySelector("#faq-question").focus();
});

function closeFaqDialog() {
  faqDialog.close();
  faqError.textContent = "";
}

document.querySelector("#close-faq-form").addEventListener("click", closeFaqDialog);
document.querySelector("#cancel-faq-form").addEventListener("click", closeFaqDialog);

faqForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = faqForm.elements.question.value.trim();
  const answer = faqForm.elements.answer.value.trim();
  if (!question || !answer) {
    faqError.textContent = "Please enter both a question and an answer.";
    return;
  }
  const faq = { id: createId(), question, answer };
  faqs = [faq, ...faqs];
  if (!saveFaqs()) {
    faqs = faqs.filter((entry) => entry.id !== faq.id);
    return;
  }
  renderFaqs();
  closeFaqDialog();
});

faqDialog.addEventListener("click", (event) => {
  if (event.target === faqDialog) closeFaqDialog();
});

addWelcome();
renderFaqs();
