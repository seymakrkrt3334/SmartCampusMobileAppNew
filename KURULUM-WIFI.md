# Kütüphane / kampüs Wi‑Fi (eduroam, gaunnet) — giriş hatası

## Neden “Sunucuya ulaşılamıyor”?

**eduroam** ve **gaunnet** gibi ağlarda telefon ile bilgisayar **birbirini göremez** (istemci izolasyonu).  
Uygulama `http://10.28.3.9:3001` gibi bilgisayar IP’sine istek atar; telefon bu adrese ulaşamaz → aynı giriş hatası.

Backend çalışıyor olsa bile sorun **Wi‑Fi politikasıdır**, şifre değil.

---

## Çözüm 1 — Bilgisayardan telefona hotspot (önerilen)

1. Windows: **Ayarlar → Ağ ve İnternet → Mobil hotspot** → Aç  
2. Telefonu bu hotspot’a bağla (eduroam’da kalabilir veya sadece hotspot).  
3. Bilgisayarda `cmd` → `ipconfig` → **Mobil Bölgesel Ağ bağdaştırıcısı** altındaki IPv4 (genelde `192.168.137.1`).  
4. `mobile/.env` dosyasını güncelle:
   ```env
   EXPO_PUBLIC_API_URL=http://192.168.137.1:3001
   ```
   (Kendi IPv4’ünü yaz — örnek sadece genel değer.)

5. Backend:
   ```bash
   cd backend
   npm run restart
   ```

6. Mobile:
   ```bash
   cd mobile
   npm start -c
   ```

7. Telefon tarayıcısında dene: `http://192.168.137.1:3001/`  
   → `Smart Campus API is running.` görünmeli.

---

## Çözüm 2 — Android emülatör (aynı PC)

Emülatörde uygulama açıyorsan `mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://10.0.2.2:3001
```

Sonra `npm start -c`. Telefon fiziksel cihaz değil, emülatör kullanılır.

---

## Çözüm 3 — ngrok (kampüs ağında kalacaksan)

1. [ngrok](https://ngrok.com) kur, backend açıkken:
   ```bash
   ngrok http 3001
   ```
2. Verilen `https://....ngrok-free.app` adresini kopyala.  
3. `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_URL=https://XXXX.ngrok-free.app
   ```
4. `npm start -c`

---

## IP değişince

Her ağda `ipconfig` ile IPv4 al; `mobile/.env` + `npm start -c` tekrarla.

Demo giriş: `DEMO-HESAPLAR.md` veya `backend/demo-accounts.csv`
