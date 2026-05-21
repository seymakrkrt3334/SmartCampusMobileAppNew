/**
 * PORT (.env) üzerinde dinleyen süreci sonlandırır (Windows + Unix).
 * Kullanım: node scripts/free-port.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const { execSync } = require("child_process");

const PORT = String(process.env.PORT || 3001);

function pidsOnPort(port) {
  const isWin = process.platform === "win32";
  if (isWin) {
    let out = "";
    try {
      out = execSync("netstat -ano", { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
    } catch {
      return [];
    }
    const pids = new Set();
    const suffix = `:${port}`;
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes("LISTENING") || !line.includes(suffix)) continue;
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (/^\d+$/.test(pid)) pids.add(pid);
    }
    return [...pids];
  }
  try {
    const out = execSync(`lsof -ti :${port}`, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    });
    return out
      .trim()
      .split(/\s+/)
      .filter((p) => /^\d+$/.test(p));
  } catch {
    return [];
  }
}

function killPid(pid) {
  if (process.platform === "win32") {
    execSync(`taskkill /PID ${pid} /F`, { stdio: "ignore" });
  } else {
    process.kill(Number(pid), "SIGTERM");
  }
}

const pids = pidsOnPort(PORT);
if (!pids.length) {
  console.log(`Port ${PORT} zaten boş.`);
  process.exit(0);
}

for (const pid of pids) {
  try {
    killPid(pid);
    console.log(`Port ${PORT}: süreç ${pid} sonlandırıldı.`);
  } catch {
    console.warn(`Port ${PORT}: süreç ${pid} kapatılamadı (zaten kapalı olabilir).`);
  }
}
