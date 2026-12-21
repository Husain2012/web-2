"use strict";

const express = require("express");
const path = require("node:path");
const { search, SafeSearchType } = require("duck-duck-scrape");

const app = express();
const port = Number(process.env.PORT) || 3000;
const publicDirectory = path.join(__dirname, "public");
const searchCache = new Map();
const requestsByIp = new Map();
const cacheDurationMs = 5 * 60 * 1000;
const rateWindowMs = 60 * 1000;
const maxRequestsPerWindow = 30;

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.static(publicDirectory, { maxAge: "1h" }));

function enforceSearchRateLimit(req, res, next) {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  let bucket = requestsByIp.get(ip);

  if (!bucket || now - bucket.startedAt >= rateWindowMs) {
    bucket = { startedAt: now, count: 0 };
    requestsByIp.set(ip, bucket);
  }

  bucket.count += 1;
  if (bucket.count > maxRequestsPerWindow) {
    const retryAfter = Math.ceil(
      (rateWindowMs - (now - bucket.startedAt)) / 1000
    );
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({
      error: "طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.",
    });
  }

  if (requestsByIp.size > 1000) {
    for (const [address, entry] of requestsByIp) {
      if (now - entry.startedAt >= rateWindowMs) {
        requestsByIp.delete(address);
      }
    }
  }
  next();
}

app.get("/api/search", enforceSearchRateLimit, async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (!query) {
    return res.status(400).json({ error: "اكتب عبارة البحث أولًا." });
  }
  if (query.length > 200) {
    return res.status(400).json({
      error: "عبارة البحث طويلة جدًا (الحد الأقصى 200 حرف).",
    });
  }

  const cacheKey = query.toLocaleLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < cacheDurationMs) {
    return res.json({ results: cached.results });
  }

  try {
    const response = await search(query, {
      safeSearch: SafeSearchType.MODERATE,
    });
    const results = (response.results || [])
      .slice(0, 8)
      .flatMap((result) => {
        try {
          const url = new URL(result.url);
          if (!["http:", "https:"].includes(url.protocol)) return [];
          return [{
            title: String(result.title || "بدون عنوان"),
            url: url.href,
            host: url.host,
            body: String(result.description || ""),
          }];
        } catch {
          return [];
        }
      });

    searchCache.set(cacheKey, { createdAt: Date.now(), results });
    if (searchCache.size > 100) {
      const oldestKey = searchCache.keys().next().value;
      searchCache.delete(oldestKey);
    }
    return res.json({ results });
  } catch (error) {
    console.error("Search request failed:", error.message);
    return res.status(502).json({
      error: "تعذّر الاتصال بخدمة البحث. تحقق من الإنترنت وحاول مجددًا.",
    });
  }
});

app.use((req, res) => {
  res.status(404).send("الصفحة غير موجودة.");
});

app.listen(port, "0.0.0.0", () => {
  console.log(`NOVA Search listening on port ${port}`);
});
