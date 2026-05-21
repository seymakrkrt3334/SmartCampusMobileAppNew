# Smart Campus — Push Bildirim & Deep Link

## Veri modeli (`data` objesi)

| Alan | Açıklama |
|------|----------|
| `type` | `GRADE_RELEASED`, `MEETING_REQUEST`, `CAMPUS_EMERGENCY`, … |
| `senderRole` | `admin`, `academician`, `student`, `system` |
| `targetRole` | Alıcı rolü |
| `screen` | Expo Router uyumlu rota (React Navigation’a çözülür) |
| `params` | **JSON string** — örn. `{"courseId":"CS101"}` |

Expo Push kuralı: `data` içindeki tüm değerler **string** olmalıdır.

## Mobil (TypeScript)

- `mobile/types/pushNotifications.ts` — tipler
- `mobile/notifications/parsePushNotificationData.ts` — parse + legacy `linkKind`
- `mobile/notifications/navigateFromNotificationData.ts` — yönlendirme
- `mobile/hooks/useNotificationRouting.ts` — `expo-notifications` response listener

`App.js` içinde `useNotificationRouting()` otomatik bağlıdır.

## Test payload’ları

`docs/push-notification-test-payloads.json` — 3 senaryo (not, randevu, acil durum).

```bash
curl -H "Content-Type: application/json" -X POST https://exp.host/--/api/v2/push/send \
  -d @docs/push-notification-test-payloads.json
```

(Gövdeyi dosyadan ilgili `requestBody` dizisini alarak gönderin; `to` alanına gerçek `ExponentPushToken[...]` yazın.)

## Expo Go sınırı

Uzaktan push (Expo Push Token) **Expo Go SDK 53+** ile çalışmaz; **development build** gerekir. Uygulama içi bildirim listesi (`/api/campus/notifications`) Expo Go’da test edilebilir.

## Ekran eşlemesi (örnek)

| `screen` | React Navigation |
|----------|------------------|
| `/(student)/grades` | Kampüs → Program sekmesi |
| `/(academic)/appointments` | `FacultyPlan` |
| `/(shared)/emergency` | `Notifications` (acil parametreleri) |
| `/(admin)/daily-notes` | `AdminDailyNotes` |
