/**
 * Geliştirici/test: API ile ileri sarılabilen sanal zaman (sunucu bellekte).
 * Üretimde kullanılmaz; sıfırlamak için süreç yeniden başlatılır.
 */
let offsetMs = 0;

function getEffectiveNow() {
  return new Date(Date.now() + offsetMs);
}

function addSimulatedMinutes(minutes) {
  const n = Number(minutes);
  if (!Number.isFinite(n) || n <= 0) return getEffectiveNow();
  offsetMs += Math.round(n * 60 * 1000);
  return getEffectiveNow();
}

function resetSimulatedTime() {
  offsetMs = 0;
  return getEffectiveNow();
}

function getSimulatedOffsetMs() {
  return offsetMs;
}

module.exports = {
  getEffectiveNow,
  addSimulatedMinutes,
  resetSimulatedTime,
  getSimulatedOffsetMs,
};
