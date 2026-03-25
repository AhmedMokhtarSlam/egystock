const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const SOURCE_URL = "http://41.33.162.236/egs4/";
const CACHE_TTL_MS = 30_000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const cache = {
  quotes: [],
  fetchedAt: 0,
};

function sendFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(error.code === "ENOENT" ? 404 : 500, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      res.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }

    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

function slugifyArabic(value, index) {
  const cleaned = value
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
  return cleaned ? `${cleaned}-${index}` : `stock-${index}`;
}

function decodeHtml(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripTags(value) {
  return decodeHtml(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function parseNumber(value) {
  const normalized = value.replace(/,/g, "").trim();
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

function parseEgxHtml(html) {
  const tableMatch = html.match(/<table[^>]*id="GridView1"[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) {
    throw new Error("تعذر العثور على جدول السوق");
  }

  const rowMatches = [...tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  if (rowMatches.length <= 1) {
    throw new Error("جدول السوق لا يحتوي على بيانات كافية");
  }

  const rows = rowMatches.slice(1);

  return rows
    .map((rowMatch, index) => {
      const cellMatches = [...rowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)];
      const cells = cellMatches.map((cellMatch) => stripTags(cellMatch[1]));

      if (cells.length < 13) {
        return null;
      }

      const [
        yearHigh,
        yearLow,
        close,
        previousClose,
        change,
        percentChange,
        dayHigh,
        dayLow,
        ask,
        bid,
        lastPrice,
        name,
        volume,
      ] = cells;

      return {
        id: slugifyArabic(name, index + 1),
        name,
        yearHigh: parseNumber(yearHigh),
        yearLow: parseNumber(yearLow),
        close: parseNumber(close),
        previousClose: parseNumber(previousClose),
        change: parseNumber(change),
        percentChange: parseNumber(percentChange),
        dayHigh: parseNumber(dayHigh),
        dayLow: parseNumber(dayLow),
        ask: parseNumber(ask),
        bid: parseNumber(bid),
        lastPrice: parseNumber(lastPrice),
        volume: parseNumber(volume),
      };
    })
    .filter(Boolean);
}

async function getEgxData() {
  const now = Date.now();
  if (cache.quotes.length && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.quotes;
  }

  const response = await fetch(SOURCE_URL, {
    headers: {
      "User-Agent": "EGX-Pulse/1.0",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`Source HTTP ${response.status}`);
  }

  const html = await response.text();
  const quotes = parseEgxHtml(html);
  cache.quotes = quotes;
  cache.fetchedAt = now;
  return quotes;
}

const server = http.createServer(async (req, res) => {
  if (req.url === "/api/egx-data") {
    try {
      const quotes = await getEgxData();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          source: SOURCE_URL,
          fetchedAt: new Date().toISOString(),
          quotes,
        })
      );
    } catch (error) {
      const statusCode = cache.quotes.length ? 200 : 502;
      res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          error: error.message,
          stale: cache.quotes.length > 0,
          fetchedAt: cache.fetchedAt ? new Date(cache.fetchedAt).toISOString() : null,
          quotes: cache.quotes,
        })
      );
    }
    return;
  }

  const requestPath = req.url === "/" ? "/index.html" : req.url;
  const safePath = path.normalize(decodeURIComponent(requestPath)).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (!error && stats.isDirectory()) {
      sendFile(path.join(filePath, "index.html"), res);
      return;
    }

    sendFile(filePath, res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`EGX Pulse running at http://${HOST}:${PORT}`);
});
