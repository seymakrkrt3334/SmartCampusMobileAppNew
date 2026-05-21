/**
 * fac0001@fac.hku.local vb. için benzersiz görünen ad (alıcı listesi / mesajlar).
 */

const TITLES = ["Dr.", "Prof. Dr.", "Dr. Öğr. Üyesi", "Öğr. Gör."];

const INTL_NAMES = [
  ["James", "Patterson"], ["Emily", "Watson"], ["Michael", "Brooks"], ["Sarah", "Collins"],
  ["David", "Hughes"], ["Lisa", "Morgan"], ["Robert", "Kelly"], ["Anna", "Schneider"],
  ["Thomas", "Weber"], ["Maria", "Garcia"], ["John", "Foster"], ["Laura", "Bennett"],
  ["Daniel", "Reed"], ["Sophie", "Martin"], ["William", "Hayes"], ["Olivia", "Turner"],
  ["Henry", "Clarke"], ["Emma", "Russell"], ["Noah", "Palmer"], ["Charlotte", "Dixon"],
  ["Ethan", "Brooks"], ["Grace", "Hayes"], ["Lucas", "Foster"], ["Chloe", "Reed"],
  ["Mason", "Cole"], ["Ava", "West"], ["Logan", "Price"], ["Mia", "Grant"],
];

const TR_NAMES = [
  ["Kerem", "Aktaş"], ["Meltem", "Ersoy"], ["Burak", "Yücel"], ["Deniz", "Korkmaz"],
  ["Canan", "Şimşek"], ["Oğuz", "Tunç"], ["Pınar", "Güven"], ["Serkan", "Bulut"],
  ["Esra", "Tekin"], ["Volkan", "Acar"], ["Aylin", "Koç"], ["Cem", "Özdemir"],
  ["Gizem", "Arı"], ["Hakan", "Yıldız"], ["İpek", "Doğan"], ["Kaan", "Ertürk"],
  ["Lale", "Fırat"], ["Murat", "Güneş"], ["Nihan", "Işık"], ["Onur", "Karaca"],
  ["Pelin", "Lale"], ["Rıza", "Mutlu"], ["Seda", "Nalbant"], ["Tolga", "Orhan"],
  ["Umut", "Pekkan"], ["Vildan", "Rüzgar"], ["Yasin", "Soylu"], ["Zehra", "Turan"],
  ["Alp", "Uçar"], ["Berna", "Vural"], ["Cihan", "Yalçın"], ["Derya", "Zengin"],
  ["Efe", "Aydın"], ["Fulya", "Bozkurt"], ["Gökhan", "Çetin"], ["Hülya", "Demirtaş"],
  ["İlker", "Engin"], ["Jale", "Filiz"], ["Koray", "Gür"], ["Leyla", "Hakan"],
  ["Mert", "İnan"], ["Nazlı", "Jankat"], ["Ozan", "Kılıç"], ["Pınar", "Liman"],
  ["Rüştü", "Mert"], ["Sibel", "Naz"], ["Tamer", "Ozan"], ["Uğur", "Polat"],
  ["Vera", "Rüştü"], ["Yeliz", "Sert"], ["Zafer", "Tuna"], ["Arda", "Ulu"],
  ["Buse", "Vardar"], ["Cenk", "Yaman"], ["Defne", "Zorlu"], ["Eren", "Akın"],
  ["Fatih", "Balcı"], ["Gamze", "Çakır"], ["Halil", "Duran"], ["İrem", "Eren"],
  ["Kadir", "Fidan"], ["Lara", "Gencer"], ["Metin", "Hacı"], ["Nur", "İlhan"],
];

function buildUniqueFacultyNames(count) {
  const TR_FIRST = TR_NAMES.map((x) => x[0]);
  const TR_LAST = TR_NAMES.map((x) => x[1]);
  const INTL_FIRST = INTL_NAMES.map((x) => x[0]);
  const INTL_LAST = INTL_NAMES.map((x) => x[1]);
  const seen = new Set();
  const out = [];
  let salt = 0;
  let guard = 0;
  while (out.length < count && guard < count * 100) {
    guard += 1;
    const idx = out.length;
    const useIntl = idx % 5 === 0;
    const title = TITLES[idx % TITLES.length];
    let first;
    let last;
    if (useIntl) {
      first = INTL_FIRST[(idx * 3 + salt * 2) % INTL_FIRST.length];
      last = INTL_LAST[(idx * 5 + salt * 7) % INTL_LAST.length];
    } else {
      first = TR_FIRST[(idx * 7 + salt) % TR_FIRST.length];
      last = TR_LAST[(idx * 11 + salt * 3) % TR_LAST.length];
    }
    const candidate = `${title} ${first} ${last}`;
    if (seen.has(candidate)) {
      salt += 1;
      continue;
    }
    seen.add(candidate);
    out.push(candidate);
  }
  let seq = out.length;
  while (out.length < count) {
    seq += 1;
    const t = TITLES[seq % TITLES.length];
    const fallback = `${t} Akademik ${seq}`;
    if (seen.has(fallback)) continue;
    seen.add(fallback);
    out.push(fallback);
  }
  return out;
}

const NAME_CACHE_MAX = 600;
let cachedNames = null;

function getNamePool() {
  if (!cachedNames) {
    cachedNames = buildUniqueFacultyNames(NAME_CACHE_MAX);
  }
  return cachedNames;
}

/** fac0042@... → 42 */
function parseFacLegacySerial(email) {
  const m = String(email || "")
    .trim()
    .toLowerCase()
    .match(/^fac(\d{4})@fac\.hku\.local$/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** 1..N arası sıra numarasına göre benzersiz unvan + ad soyad */
function facultyNameForSerial(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 1) return "Dr. Akademik Personel";
  const pool = getNamePool();
  return pool[(n - 1) % pool.length];
}

function facultyNameForEmail(email) {
  const serial = parseFacLegacySerial(email);
  if (serial != null) return facultyNameForSerial(serial);
  return null;
}

module.exports = {
  facultyNameForSerial,
  facultyNameForEmail,
  parseFacLegacySerial,
  buildUniqueFacultyNames,
};
