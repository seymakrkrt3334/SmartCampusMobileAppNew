const MIN_FORM_MS = 300;

function antiBot(req, res, next) {
  if (process.env.DISABLE_ANTIBOT === "1" || process.env.DISABLE_ANTIBOT === "true") {
    return next();
  }

  const hp = req.body?._hp;
  if (hp != null && String(hp).trim() !== "") {
    return res.status(400).json({
      message: "İstek reddedildi.",
    });
  }

  const ts = Number(req.body?._ts);
  if (Number.isFinite(ts) && ts > 0) {
    const elapsed = Date.now() - ts;
    if (elapsed < MIN_FORM_MS) {
      return res.status(400).json({
        message: "Form çok hızlı gönderildi. Lütfen birkaç saniye bekleyip tekrar deneyin.",
      });
    }
    if (elapsed > 30 * 60 * 1000) {
      return res.status(400).json({
        message: "Oturum süresi doldu. Sayfayı yenileyip tekrar deneyin.",
      });
    }
  }

  return next();
}

module.exports = { antiBot };
