const buckets = new Map();

function clientKey(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function rateLimitAuth({ windowMs = 15 * 60 * 1000, maxAttempts = 12 } = {}) {
  return (req, res, next) => {
    const key = `${req.path}:${clientKey(req)}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || now - entry.start > windowMs) {
      entry = { start: now, count: 0 };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > maxAttempts) {
      return res.status(429).json({
        message: "Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.",
      });
    }
    return next();
  };
}

module.exports = { rateLimitAuth };
