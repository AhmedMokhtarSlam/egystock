const STORAGE_KEYS = {
  watchlist: "egx-pulse-watchlist",
};

const REFRESH_MS = 30_000;

const UI_TEXT = {
  marketOpen: "مفتوح",
  marketClosed: "مغلق",
  loading: "جارٍ تحميل بيانات السوق المصرية...",
  sourceLabel: "رابط السوق المباشر",
  connected: (count) => `تم تحميل ${formatNumber(count)} سهم من شاشة السوق المباشرة.`,
  fallback: (message) => `تعذر تحميل بيانات السوق (${message}).`,
  stocksCount: "عدد الأسهم",
  breadth: "الصاعد / الهابط",
  totalVolume: "إجمالي الحجم",
  topMover: "الأكثر حركة",
  topGainer: "أعلى صعود",
  topLoser: "أكبر هبوط",
  lowestPrice: "أقل سعر",
  boardCoverage: "عدد الشركات المعروضة",
  breadthNote: "أداء الجلسة الحالية",
  volumeNote: "إجمالي حجم التداول",
  topMoverNote: "أعلى تغير نسبي",
  topGainerNote: "أفضل سهم في الجلسة",
  topLoserNote: "أضعف سهم في الجلسة",
  lowestPriceNote: "أقل سعر تداول حالي",
  watch: "متابعة",
  watching: "مضاف",
  noWatchlist: "لا توجد أسهم محفوظة بعد. اضغط متابعة بجوار أي سهم لإضافته هنا.",
  noRows: "لا توجد نتائج مطابقة للبحث الحالي.",
  shares: "سهم",
};

const state = {
  quotes: [],
  searchTerm: "",
  watchlist: loadJson(STORAGE_KEYS.watchlist, []),
};

const elements = {
  summaryGrid: document.getElementById("summaryGrid"),
  statsStrip: document.getElementById("statsStrip"),
  tableBody: document.getElementById("stocksTableBody"),
  searchInput: document.getElementById("searchInput"),
  lastUpdated: document.getElementById("lastUpdated"),
  marketStatusBadge: document.getElementById("marketStatusBadge"),
  statusMessage: document.getElementById("statusMessage"),
  refreshButton: document.getElementById("refreshButton"),
  watchlist: document.getElementById("watchlist"),
  emptyStateTemplate: document.getElementById("emptyStateTemplate"),
};

function loadJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatPrice(value) {
  return new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function formatNumber(value) {
  return new Intl.NumberFormat("ar-EG", {
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function formatPercent(value) {
  const formatted = new Intl.NumberFormat("ar-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value || 0));
  return `${value >= 0 ? "+" : "-"}${formatted}%`;
}

function getMarketStatus() {
  const now = new Date();
  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const isTradingDay = day >= 0 && day <= 4;
  const isOpen = isTradingDay && minutes >= 600 && minutes <= 870;
  return isOpen ? UI_TEXT.marketOpen : UI_TEXT.marketClosed;
}

function setStatus(message, isError = false) {
  const marketStatus = getMarketStatus();
  const badgeClass = isError ? "fallback" : marketStatus === UI_TEXT.marketOpen ? "open" : "closed";
  elements.marketStatusBadge.textContent = isError ? "مشكلة بالبيانات" : marketStatus;
  elements.marketStatusBadge.className = `status-badge ${badgeClass}`;
  elements.statusMessage.textContent = message;
  elements.lastUpdated.textContent = new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());
}

function getFilteredQuotes() {
  const term = state.searchTerm.trim().toLowerCase();
  const filtered = !term
    ? state.quotes
    : state.quotes.filter((quote) => quote.name.toLowerCase().includes(term));

  return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "ar"));
}

function renderSummary() {
  const gainers = state.quotes.filter((quote) => quote.percentChange > 0).length;
  const losers = state.quotes.filter((quote) => quote.percentChange < 0).length;
  const totalVolume = state.quotes.reduce((sum, quote) => sum + quote.volume, 0);
  const topMover = [...state.quotes].sort(
    (a, b) => Math.abs(b.percentChange) - Math.abs(a.percentChange)
  )[0];

  const cards = [
    {
      label: UI_TEXT.stocksCount,
      value: formatNumber(state.quotes.length),
      note: UI_TEXT.boardCoverage,
    },
    {
      label: UI_TEXT.breadth,
      value: `${formatNumber(gainers)} / ${formatNumber(losers)}`,
      note: UI_TEXT.breadthNote,
    },
    {
      label: UI_TEXT.totalVolume,
      value: formatNumber(totalVolume),
      note: UI_TEXT.volumeNote,
    },
    {
      label: UI_TEXT.topMover,
      value: topMover ? topMover.name : "-",
      note: topMover ? formatPercent(topMover.percentChange) : UI_TEXT.loading,
    },
  ];

  elements.summaryGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="summary-card">
          <span>${card.label}</span>
          <strong>${card.value}</strong>
          <small>${card.note}</small>
        </article>
      `
    )
    .join("");
}

function renderStatsStrip() {
  const tradableQuotes = state.quotes.filter((quote) => quote.lastPrice > 0 || quote.close > 0);
  const topGainer = [...tradableQuotes].sort((a, b) => b.percentChange - a.percentChange)[0];
  const topLoser = [...tradableQuotes].sort((a, b) => a.percentChange - b.percentChange)[0];
  const lowestPrice = [...tradableQuotes].sort(
    (a, b) => (a.lastPrice || a.close) - (b.lastPrice || b.close)
  )[0];

  const stats = [
    {
      className: "gainer",
      label: UI_TEXT.topGainer,
      value: topGainer ? topGainer.name : "-",
      note: topGainer ? `${formatPercent(topGainer.percentChange)} • ${formatPrice(topGainer.lastPrice || topGainer.close)}` : UI_TEXT.topGainerNote,
    },
    {
      className: "loser",
      label: UI_TEXT.topLoser,
      value: topLoser ? topLoser.name : "-",
      note: topLoser ? `${formatPercent(topLoser.percentChange)} • ${formatPrice(topLoser.lastPrice || topLoser.close)}` : UI_TEXT.topLoserNote,
    },
    {
      className: "low",
      label: UI_TEXT.lowestPrice,
      value: lowestPrice ? lowestPrice.name : "-",
      note: lowestPrice ? `${formatPrice(lowestPrice.lastPrice || lowestPrice.close)} • ${formatNumber(lowestPrice.volume)} ${UI_TEXT.shares}` : UI_TEXT.lowestPriceNote,
    },
  ];

  elements.statsStrip.innerHTML = stats
    .map(
      (item) => `
        <article class="mini-stat ${item.className}">
          <span>${item.label}</span>
          <strong>${item.value}</strong>
          <small>${item.note}</small>
        </article>
      `
    )
    .join("");
}

function renderTable() {
  const quotes = getFilteredQuotes();

  if (!quotes.length) {
    elements.tableBody.innerHTML = "";
    elements.tableBody.append(elements.emptyStateTemplate.content.cloneNode(true));
    return;
  }

  elements.tableBody.innerHTML = quotes
    .map((quote) => {
      const watchActive = state.watchlist.includes(quote.id);
      const changeClass = quote.percentChange >= 0 ? "positive" : "negative";

      return `
        <tr>
          <td class="company-cell">
            <strong>${quote.name}</strong>
            <span>${quote.lastPrice > 0 ? formatPrice(quote.lastPrice) : formatPrice(quote.close)}</span>
          </td>
          <td>${formatPrice(quote.lastPrice)}</td>
          <td class="change-cell ${changeClass}">${formatNumber(quote.change)}</td>
          <td class="change-cell ${changeClass}">${formatPercent(quote.percentChange)}</td>
          <td>${formatPrice(quote.ask)}</td>
          <td>${formatPrice(quote.bid)}</td>
          <td>${formatPrice(quote.dayHigh)}</td>
          <td>${formatPrice(quote.dayLow)}</td>
          <td>${formatNumber(quote.volume)}</td>
          <td>
            <button class="watch-toggle ${watchActive ? "active" : ""}" data-watch="${quote.id}">
              ${watchActive ? UI_TEXT.watching : UI_TEXT.watch}
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  elements.tableBody.querySelectorAll("[data-watch]").forEach((button) => {
    button.addEventListener("click", () => toggleWatch(button.dataset.watch));
  });
}

function renderWatchlist() {
  const watchedQuotes = state.watchlist
    .map((id) => state.quotes.find((quote) => quote.id === id))
    .filter(Boolean);

  if (!watchedQuotes.length) {
    elements.watchlist.innerHTML = `<p class="status-message">${UI_TEXT.noWatchlist}</p>`;
    return;
  }

  elements.watchlist.innerHTML = watchedQuotes
    .map((quote) => {
      const changeClass = quote.percentChange >= 0 ? "positive" : "negative";
      return `
        <article class="watch-item">
          <span>
            <strong>${quote.name}</strong>
            <span>${formatNumber(quote.volume)} ${UI_TEXT.shares}</span>
          </span>
          <span class="change-cell ${changeClass}">
            ${formatPrice(quote.lastPrice)} • ${formatPercent(quote.percentChange)}
          </span>
        </article>
      `;
    })
    .join("");
}

function toggleWatch(id) {
  if (state.watchlist.includes(id)) {
    state.watchlist = state.watchlist.filter((item) => item !== id);
  } else {
    state.watchlist = [...state.watchlist, id];
  }

  saveJson(STORAGE_KEYS.watchlist, state.watchlist);
  renderTable();
  renderWatchlist();
}

async function fetchQuotes() {
  setStatus(UI_TEXT.loading);

  try {
    const response = await fetch("/api/egx-data");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    state.quotes = Array.isArray(payload.quotes) ? payload.quotes : [];
    setStatus(UI_TEXT.connected(state.quotes.length));
    renderSummary();
    renderStatsStrip();
    renderTable();
    renderWatchlist();
  } catch (error) {
    state.quotes = [];
    renderSummary();
    renderStatsStrip();
    renderTable();
    renderWatchlist();
    setStatus(UI_TEXT.fallback(error.message), true);
  }
}

elements.searchInput.addEventListener("input", (event) => {
  state.searchTerm = event.target.value;
  renderTable();
});

elements.refreshButton.addEventListener("click", () => {
  fetchQuotes();
});

fetchQuotes();
setInterval(fetchQuotes, REFRESH_MS);
