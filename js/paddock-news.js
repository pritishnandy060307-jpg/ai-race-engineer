const NEWS_FILE = "data/motorsport-news.json";
const CATEGORY_LABELS = {
  "Formula 1":"Formula 1","Formula E":"Formula E","MotoGP":"MotoGP",
  "Endurance":"Endurance","Rally":"Rally","Electric Racing":"Electric Racing",
  "Engineering":"Engineering","Formula Student":"Formula Student",
  "General Motorsport":"Motorsport"
};
const paddockState = {items:[],initialized:false,loading:false,failed:false};

function escapeNewsHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(char) {
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char];
  });
}
function safeNewsUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch (_) { return ""; }
}
function formatNewsDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined,{day:"numeric",month:"short",year:"numeric"}).format(date);
}
function formatUpdated(value) {
  if (!value) return "First feed refresh pending";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Update time unavailable";
  return "Updated " + new Intl.DateTimeFormat(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(date);
}
function categoryLabel(value) { return CATEGORY_LABELS[value] || value || "Motorsport"; }
function storyImage(url, alt, featured) {
  const safe = safeNewsUrl(url);
  const className = featured ? "paddock-feature-image" : "paddock-story-image";
  if (!safe) return '<div class="' + className + '" aria-hidden="true"></div>';
  return '<div class="' + className + '"><img src="' + escapeNewsHtml(safe) + '" alt="' + escapeNewsHtml(alt) + '" loading="lazy" referrerpolicy="no-referrer"></div>';
}
function renderFeatured(item) {
  const link = safeNewsUrl(item.link);
  if (!link) return "";
  return '<article class="paddock-feature-card"><div class="paddock-feature-copy">' +
    '<span class="paddock-feature-kicker">TOP STORY · ' + escapeNewsHtml(categoryLabel(item.category)) + '</span>' +
    '<h3>' + escapeNewsHtml(item.title || "Untitled story") + '</h3>' +
    '<p>' + escapeNewsHtml(item.summary || "Open the publisher article for the full report.") + '</p>' +
    '<a href="' + escapeNewsHtml(link) + '" target="_blank" rel="noopener noreferrer">Read at ' + escapeNewsHtml(item.source || "publisher") + ' ↗</a>' +
    '</div>' + storyImage(item.image,item.title,true) + '</article>';
}
function renderStory(item) {
  const link = safeNewsUrl(item.link);
  if (!link) return "";
  return '<article class="paddock-story">' + storyImage(item.image,item.title,false) +
    '<div class="paddock-story-copy"><div class="paddock-story-meta"><span class="paddock-tag">' +
    escapeNewsHtml(categoryLabel(item.category)) + '</span><span>' + formatNewsDate(item.publishedAt) + '</span></div>' +
    '<h3><a href="' + escapeNewsHtml(link) + '" target="_blank" rel="noopener noreferrer">' +
    escapeNewsHtml(item.title || "Untitled story") + '</a></h3><p>' +
    escapeNewsHtml(item.summary || "Open the original source for the full story.") +
    '</p><div class="paddock-story-footer"><span>' + escapeNewsHtml(item.source || "Publisher") +
    '</span><a href="' + escapeNewsHtml(link) + '" target="_blank" rel="noopener noreferrer">Read story ↗</a></div></div></article>';
}
function renderPaddockNews() {
  const search = (document.getElementById("paddockSearch")?.value || "").trim().toLowerCase();
  const category = document.getElementById("paddockCategory")?.value || "all";
  const featured = document.getElementById("paddockFeatured");
  const grid = document.getElementById("paddockNewsGrid");
  const count = document.getElementById("paddockStoryCount");
  if (!featured || !grid || !count) return;
  const filtered = paddockState.items.filter(function(item) {
    const categoryMatch = category === "all" || item.category === category;
    const haystack = [item.title,item.summary,item.source,item.category].concat(item.tags || []).join(" ").toLowerCase();
    return categoryMatch && (!search || haystack.includes(search));
  });
  count.textContent = filtered.length + (filtered.length === 1 ? " story" : " stories");
  if (!filtered.length) {
    featured.innerHTML = "";
    grid.innerHTML = '<div class="paddock-empty">' +
      (paddockState.items.length ? "No stories match these filters. Try another category or search term." :
      "The feed has not been populated yet. The scheduled GitHub refresh will publish stories after it runs. You can still follow the source sites below.") +
      '</div>';
    return;
  }
  featured.innerHTML = renderFeatured(filtered[0]);
  grid.innerHTML = filtered.slice(1).map(renderStory).join("");
  if (filtered.length === 1) grid.innerHTML = '<div class="paddock-empty">You are all caught up in this category.</div>';
}
async function loadPaddockNews(force) {
  if (paddockState.loading) return;
  const status = document.getElementById("paddockFeedStatus");
  const updated = document.getElementById("paddockLastUpdated");
  const refresh = document.getElementById("paddockRefresh");
  if (!status || !updated) return;
  paddockState.loading = true;
  if (refresh) refresh.disabled = true;
  if (!paddockState.items.length) status.textContent = "Loading publisher feeds…";
  try {
    const response = await fetch(NEWS_FILE + "?v=" + (force ? Date.now() : "latest"),{cache:"no-store"});
    if (!response.ok) throw new Error("News feed returned HTTP " + response.status);
    const data = await response.json();
    paddockState.items = Array.isArray(data.items) ? data.items : [];
    paddockState.failed = false;
    updated.textContent = formatUpdated(data.lastUpdated);
    const connected = Array.isArray(data.feeds) ? data.feeds.filter(function(feed){return feed.ok;}).length : 0;
    status.textContent = paddockState.items.length + " stories · " + connected + " feeds connected";
    renderPaddockNews();
  } catch (error) {
    paddockState.failed = true;
    status.textContent = "News feed unavailable";
    updated.textContent = "Check the feed refresh workflow";
    const grid = document.getElementById("paddockNewsGrid");
    if (grid && !paddockState.items.length) {
      grid.innerHTML = '<div class="paddock-empty">The news JSON feed could not be loaded. Check that GitHub Pages is serving <code>data/motorsport-news.json</code> and that the scheduled refresh workflow has run.</div>';
    }
    console.error("Paddock news load failed:",error);
  } finally {
    paddockState.loading = false;
    if (refresh) refresh.disabled = false;
  }
}
function initPaddockNews() {
  if (!paddockState.initialized) {
    document.getElementById("paddockSearch")?.addEventListener("input",renderPaddockNews);
    document.getElementById("paddockCategory")?.addEventListener("change",renderPaddockNews);
    document.getElementById("paddockRefresh")?.addEventListener("click",function(){loadPaddockNews(true);});
    paddockState.initialized = true;
  }
  if (!paddockState.items.length || paddockState.failed) loadPaddockNews(false);
  else renderPaddockNews();
}
window.initPaddockNews = initPaddockNews;
