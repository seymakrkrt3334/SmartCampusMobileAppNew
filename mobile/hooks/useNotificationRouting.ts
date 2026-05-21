import { useEffect, useRef } from "react";
import type { NotificationResponse } from "expo-notifications";
import { navigationRef } from "../navigation/rootNavigation";
import { navigateFromNotificationData } from "../notifications/navigateFromNotificationData";
import {
  addNotificationResponseListener,
  isExpoGoClient,
} from "../utils/pushNotifications";

export type UseNotificationRoutingOptions = {
  /** false ise listener kurulmaz (test) */
  enabled?: boolean;
  /** Bildirime tıklandıktan sonra (analytics vb.) */
  onRouted?: (response: NotificationResponse) => void;
};

async function handleNotificationResponse(
  response: NotificationResponse,
  onRouted?: (response: NotificationResponse) => void
) {
  const data = (response.notification.request.content.data || {}) as Record<string, unknown>;
  const ok = navigateFromNotificationData(navigationRef, data);
  if (ok) onRouted?.(response);
}

/**
 * Push bildirimine tıklanınca `data.screen` + `data.params` ile yönlendirir.
 * Soğuk başlangıç: son tıklanan bildirim `getLastNotificationResponseAsync` ile işlenir.
 */
export function useNotificationRouting(options: UseNotificationRoutingOptions = {}) {
  const { enabled = true, onRouted } = options;
  const handledColdStart = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;

    let subscription = { remove: () => {} };

    const setup = async () => {
      subscription = await addNotificationResponseListener((response) => {
        handleNotificationResponse(response, onRouted);
      });

      if (!isExpoGoClient() && !handledColdStart.current) {
        handledColdStart.current = true;
        try {
          const Notifications = await import("expo-notifications");
          const last = await Notifications.getLastNotificationResponseAsync();
          if (last) {
            await handleNotificationResponse(last, onRouted);
          }
        } catch {
          /* ignore */
        }
      }
    };

    setup();

    return () => subscription.remove();
  }, [enabled, onRouted]);
}
