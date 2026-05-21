# Aynı Wi-Fi ama "Sunucuya ulaşılamıyor" — çözümler

Bağlantı testi **tamam** ama giriş **olmuyorsa** veya ikisi de olmuyorsa: çoğu üniversite/kafe Wi-Fi’si telefon ile bilgisayarı **birbirine göstermez** (AP izolasyonu).

## Çözüm A — Telefon hotspot (en kolay, önerilen)

1. Telefonda **Kişisel erişim noktası / Hotspot** açın.
2. Bilgisayarı **telefonun internetine** bağlayın (PC → telefon Wi-Fi).
3. Bilgisayarda `ipconfig` → bağlandığınız adaptörün IPv4 (genelde `192.168.43.x` veya `192.168.137.x`).
4. `mobile/.env` güncelleyin:
   ```env
   EXPO_PUBLIC_API_URL=http://YENI_IP:3001
   ```
5. Backend: `npm start` · Mobil: `npm start -c`

## Çözüm B — USB ile Android (emülatör / USB hata ayıklama)

Telefon USB ile PC’ye takılı ve USB hata ayıklama açık:

```bash
adb reverse tcp:3001 tcp:3001
```

`mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://127.0.0.1:3001
```

Metro: `npm start -c`

## Çözüm C — Windows güvenlik duvarı

**Yönetici** CMD:

```bash
netsh advfirewall firewall add rule name="Smart Campus 3001" dir=in action=allow protocol=TCP localport=3001
```

Güvenlik duvarı → **Node.js** için Özel ağda izin ver.

## Çözüm D — Backend’i yeniden başlat

`.env` içinde `DISABLE_ANTIBOT=1` olmalı (geliştirme).

```bash
cd backend
# Ctrl+C ile durdur
npm start
```

Mobil:

```bash
cd mobile
npm start -c
```

## Test

Telefon **Chrome**’da: `http://BILGISAYAR_IP:3001/`  
JSON görünmeli. Görünmüyorsa uygulama da bağlanamaz.

## Giriş

- `student@smartcampus.local` / `Student123!`
- Demo’ya dokun → **2 sn bekle** → Giriş
