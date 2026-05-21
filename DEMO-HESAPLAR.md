# Demo hesaplar (geliştirme)

> Her kullanıcının **benzersiz şifresi** vardır. Tam liste: `backend/demo-accounts.csv`

**Yalnızca akademisyenler:** `backend/faculty-accounts.csv`  
Oluşturmak için: `cd backend && npm run export-faculty`

## Hızlı giriş (mobil demo chip’leri ile aynı)

| Rol | Kullanıcı adı (e-posta) | Şifre |
|-----|-------------------------|--------|
| Yönetim | admin@smartcampus.local | Adm!HKU2026x1 |
| Akademisyen | faculty@smartcampus.local | Fac!DemoMain9 |
| Akademisyen | faculty2@smartcampus.local | Fac!Demo2HKU9 |
| Öğrenci | student@smartcampus.local | Stu!DemoMain9 |
| Öğrenci | ogr0001@bulk.hku.local veya HKU-000001 | Ogr0001#8946 |

## Toplu öğrenci şifre kuralı

`ogrNNNN@bulk.hku.local` → şifre: `OgrNNNN#XXXX` (XXXX hesaplanır, her numara farklı)

Örnek: `ogr0042@bulk.hku.local` → `Ogr0042#...` (CSV’den bakın)

## Toplu akademisyen

`fpool-f*-s*@fac.hku.local` → her e-posta için farklı şifre (`demo-accounts.csv`)

## Veritabanını güncelleme

```bash
cd backend
npm run db:seed
npm run export-accounts
```

## Mobil API adresi

`mobile/.env`:
```
EXPO_PUBLIC_API_URL=http://10.28.3.9:3001
```

Değişiklikten sonra: `npm start -c` (mobile klasöründe)
