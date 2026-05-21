# Hoca ve öğrenci kayıtları

**Tam liste (Excel):** `backend/demo-accounts.csv`  
**Şifre mantığı:** `backend/utils/demoPasswords.js`

## Demo giriş (mobil uygulamada chip ile aynı)

| Rol | Kullanıcı adı | Şifre |
|-----|---------------|--------|
| Öğrenci | student@smartcampus.local | Stu!DemoMain9 |
| Öğrenci | ogr0001@bulk.hku.local veya HKU-000001 | Ogr0001#8946 |
| Akademisyen | faculty@smartcampus.local | Fac!DemoMain9 |
| Yönetim | admin@smartcampus.local | Adm!HKU2026x1 |

## Toplu öğrenci şifresi

`ogrNNNN@bulk.hku.local` → `OgrNNNN#XXXX` (her NNNN farklı — CSV’ye bakın)

## Toplu akademisyen

Her e-posta için farklı şifre → `demo-accounts.csv`

## Güncelleme komutları

```bash
cd backend
npm run rehash-passwords
npm run export-accounts
npm run restart
```

## Mobil API

`mobile/.env` → `EXPO_PUBLIC_API_URL=http://192.168.1.36:3001`  
Sonra mobile’da: `npm start -c`
