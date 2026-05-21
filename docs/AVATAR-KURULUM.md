# Profil fotoğrafı (Avatar) — Kurulum

## 1. Kütüphane (Expo)

```bash
cd mobile
npx expo install expo-image-picker expo-linear-gradient
```

`app.config.js` içinde plugin (projede mevcut):

```js
[
  "expo-image-picker",
  {
    photosPermission: "Profil fotoğrafı için galeriye erişim gerekir.",
    cameraPermission: "Profil fotoğrafı için kameraya erişim gerekir.",
  },
],
```

İzin kodu: `mobile/utils/avatarUpload.ts` → `requestGalleryPermission()`

## 2. Bileşenler

| Dosya | Rol |
|--------|-----|
| `mobile/components/AvatarPicker.tsx` | Yuvarlak avatar, gradyan + baş harfler, kamera rozeti |
| `mobile/components/StudentProfileCard.js` | Campus Hub profil kartı |
| `mobile/utils/avatarUpload.ts` | Seçim, FormData yükleme, base64 yedek |

## 3. Backend

```bash
cd backend
npm install multer
```

`.env`:

```env
PUBLIC_API_URL=http://192.168.1.36:3001
```

| Endpoint | Açıklama |
|----------|----------|
| `POST /api/auth/me/avatar` | `multipart/form-data`, alan: `avatar` |
| `PATCH /api/auth/me/profile` | `{ "avatarUrl": "" }` kaldırma veya base64 |

Dosyalar: `backend/uploads/avatars/user-{id}.jpg`

## 4. FormData örneği

```ts
import { pickAvatarFromLibrary, uploadImageToServer } from "../utils/avatarUpload";

const picked = await pickAvatarFromLibrary();
if (!picked) return; // kullanıcı iptal
const user = await uploadImageToServer(picked);
```

## 5. Test

1. `npm run restart` (backend)
2. `npm start -c` (mobile)
3. Campus Hub → avatara dokun → galeri → seç → DOLU görünür
