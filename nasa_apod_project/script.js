// NASA APOD API configuration.
// DEMO_KEY is suitable for testing but has strict rate limits.
// Get a personal key at https://api.nasa.gov/ and replace the value below.
const API_KEY = "DEMO_KEY";
const API_URL = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";
const STORAGE_KEY = "nasaApodSearches";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const imageContainer = document.getElementById("current-image-container");
const searchHistory = document.getElementById("search-history");
const displayDate = document.getElementById("display-date");
const historyCount = document.getElementById("history-count");

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getSavedSearches() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(item => typeof item === "string") : [];
  } catch (error) {
    console.warn("Could not read search history:", error);
    return [];
  }
}

// Save dates only (not the full API response), keeping newest searches first.
function saveSearch(date) {
  const searches = getSavedSearches().filter(savedDate => savedDate !== date);
  searches.unshift(date);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(searches));
}

// Render the saved dates. Event delegation handles clicks on each history item.
function addSearchToHistory() {
  const searches = getSavedSearches();
  historyCount.textContent = searches.length;
  searchHistory.innerHTML = "";

  if (searches.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-history";
    emptyItem.textContent = "Your discoveries will appear here.";
    searchHistory.appendChild(emptyItem);
    return;
  }

  searches.forEach(date => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.date = date;
    button.setAttribute("aria-label", `View astronomy picture for ${date}`);

    const dateText = document.createElement("span");
    dateText.textContent = date;
    const arrow = document.createElement("span");
    arrow.className = "history-arrow";
    arrow.textContent = "↗";

    button.append(dateText, arrow);
    item.appendChild(button);
    searchHistory.appendChild(item);
  });
}

function showLoading() {
  imageContainer.innerHTML = `
    <div class="loading-state">
      <span class="loader" aria-hidden="true"></span>
      <p>Receiving signals from space…</p>
    </div>`;
}

function showError(message) {
  imageContainer.innerHTML = "";
  const wrapper = document.createElement("div");
  wrapper.className = "error-state";
  const heading = document.createElement("strong");
  heading.textContent = "Houston, we have a problem.";
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  wrapper.append(heading, paragraph);
  imageContainer.appendChild(wrapper);
}

function displayImage(data) {
  imageContainer.innerHTML = "";
  const article = document.createElement("article");
  article.className = "apod-card";

  if (data.media_type === "image") {
    const image = document.createElement("img");
    image.className = "apod-image";
    image.src = data.hdurl || data.url;
    image.alt = data.title ? `NASA astronomy image: ${data.title}` : "NASA Astronomy Picture of the Day";
    image.loading = "lazy";
    image.onerror = () => {
      image.alt = "The astronomy image could not be loaded.";
    };
    article.appendChild(image);
  } else if (data.media_type === "video") {
    const video = document.createElement("iframe");
    video.className = "apod-video";
    video.src = data.url;
    video.title = data.title || "NASA astronomy video";
    video.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    video.allowFullscreen = true;
    article.appendChild(video);
  } else {
    const notice = document.createElement("p");
    notice.className = "error-state";
    notice.textContent = `Unsupported media type: ${data.media_type || "unknown"}.`;
    article.appendChild(notice);
  }

  const details = document.createElement("div");
  details.className = "apod-details";

  const title = document.createElement("h3");
  title.textContent = data.title || "Untitled cosmic discovery";

  const meta = document.createElement("p");
  meta.className = "apod-meta";
  meta.textContent = `${data.date || ""}${data.copyright ? ` · © ${data.copyright}` : ""}`;

  const explanation = document.createElement("p");
  explanation.className = "apod-explanation";
  explanation.textContent = data.explanation || "No explanation is available for this entry.";

  details.append(title, meta, explanation);

  if (data.copyright) {
    const copyright = document.createElement("p");
    copyright.className = "copyright";
    copyright.textContent = `Image credit: ${data.copyright}`;
    details.appendChild(copyright);
  }

  if (data.url) {
    const link = document.createElement("a");
    link.className = "apod-link";
    link.href = data.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View original media ↗";
    details.appendChild(link);
  }

  article.appendChild(details);
  imageContainer.appendChild(article);
  displayDate.textContent = data.date || "NASA APOD";
  document.querySelector(".section-heading h2").textContent =
    data.date === getLocalDateString() ? "Today's discovery" : "Your discovery";
}

async function fetchApod(date) {
  // The newer NASA APOD Basic API uses YYMMDD in the single-date URL.
  // Example: 2026-12-06 becomes /apod-basic/261206
  const compactDate = date.slice(2).replaceAll("-", "");
  const params = new URLSearchParams({ api_key: API_KEY });
  const response = await fetch(`${API_URL}/${compactDate}?${params.toString()}`);

  if (!response.ok) {
    let message = `NASA APOD request failed (${response.status}).`;
    try {
      const errorData = await response.json();
      if (errorData.message) message = errorData.message;
      else if (errorData.error && errorData.error.message) message = errorData.error.message;
    } catch (_) {
      // Keep the default HTTP error message.
    }
    throw new Error(message);
  }

  const data = await response.json();
  // The APOD Basic service returns one object for a single-date request.
  return Array.isArray(data) ? data[0] : data;
}

// Fetch and display today's APOD when the page loads.
async function getCurrentImageOfTheDay() {
  const currentDate = getLocalDateString();
  searchInput.max = currentDate;
  searchInput.value = currentDate;
  displayDate.textContent = currentDate;
  showLoading();

  try {
    const data = await fetchApod(currentDate);
    displayImage(data);
  } catch (error) {
    showError(error.message || "Unable to load today's picture. Please try again.");
  }
}

// Fetch the selected date, display it, and save the date in local storage.
async function getImageOfTheDay(date) {
  if (!date) return;

  if (date > getLocalDateString()) {
    showError("Please choose today or an earlier date.");
    return;
  }

  showLoading();
  try {
    const data = await fetchApod(date);
    displayImage(data);
    saveSearch(date);
    addSearchToHistory();
  } catch (error) {
    showError(error.message || "Unable to fetch the picture for this date. Please try again.");
  }
}

searchForm.addEventListener("submit", event => {
  event.preventDefault();
  const selectedDate = searchInput.value;
  if (selectedDate) getImageOfTheDay(selectedDate);
});

searchHistory.addEventListener("click", event => {
  const button = event.target.closest("button[data-date]");
  if (!button) return;

  const selectedDate = button.dataset.date;
  searchInput.value = selectedDate;
  getImageOfTheDay(selectedDate);
});

document.addEventListener("DOMContentLoaded", () => {
  addSearchToHistory();
  getCurrentImageOfTheDay();
});
