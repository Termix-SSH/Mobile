/**
 * TermixSessionService - the Android foreground service that keeps open
 * sessions alive in the background, and the short iOS finishing time.
 * Every call is safe where the module is missing (web, Expo Go, tests).
 */
import { requireOptionalNativeModule } from "expo-modules-core";

interface NativeSessionService {
  isSupported?: boolean;
  show(
    title: string,
    lines: string[],
    actionLabel: string,
    channelName: string,
  ): boolean;
  /** Same with a bar: -1 is no transfer, -2 a transfer of unknown size. */
  showWithProgress?(
    title: string,
    lines: string[],
    actionLabel: string,
    channelName: string,
    progress: number,
  ): boolean;
  hide(): void;
  showAlert?(
    id: number,
    title: string,
    body: string,
    url: string,
    critical: boolean,
    channelName: string,
    criticalChannelName: string,
  ): boolean;
  isRunning(): boolean;
  notificationsEnabled(): boolean;
  ignoresBatteryOptimizations(): boolean;
  openBatteryOptimizationSettings(): boolean;
  openNotificationSettings(): boolean;
  beginGrace(): Promise<void>;
  endGrace(): Promise<void>;
  addListener(event: "onDisconnectAll", cb: () => void): { remove(): void };
}

const native = requireOptionalNativeModule<NativeSessionService>(
  "TermixSessionService",
);

export interface ServiceContent {
  title: string;
  lines: string[];
  actionLabel: string;
  channelName: string;
  /** Percent of the running file transfers, null while no size is known. */
  progress?: number | null;
}

export const isSessionServiceAvailable = native?.isSupported === true;

/** Starts or updates the notification. False when Android did not allow it. */
export function showSessionService(content: ServiceContent): boolean {
  if (!native) return false;
  try {
    if (native.showWithProgress) {
      const { progress } = content;
      return native.showWithProgress(
        content.title,
        content.lines,
        content.actionLabel,
        content.channelName,
        progress === undefined ? -1 : (progress ?? -2),
      );
    }
    return native.show(
      content.title,
      content.lines,
      content.actionLabel,
      content.channelName,
    );
  } catch {
    return false;
  }
}

/** Android only: shows a server alert. False when it could not. */
export function showAlertNotification(alert: {
  id: number;
  title: string;
  body: string;
  url: string;
  critical: boolean;
  channelName: string;
  criticalChannelName: string;
}): boolean {
  if (!native?.showAlert) return false;
  try {
    return native.showAlert(
      alert.id,
      alert.title,
      alert.body,
      alert.url,
      alert.critical,
      alert.channelName,
      alert.criticalChannelName,
    );
  } catch {
    return false;
  }
}

export function hideSessionService(): void {
  try {
    native?.hide();
  } catch {}
}

export function isSessionServiceRunning(): boolean {
  try {
    return native?.isRunning() ?? false;
  } catch {
    return false;
  }
}

export function notificationsEnabled(): boolean {
  try {
    return native?.notificationsEnabled() ?? true;
  } catch {
    return true;
  }
}

export function ignoresBatteryOptimizations(): boolean {
  try {
    return native?.ignoresBatteryOptimizations() ?? true;
  } catch {
    return true;
  }
}

export function openBatteryOptimizationSettings(): boolean {
  try {
    return native?.openBatteryOptimizationSettings() ?? false;
  } catch {
    return false;
  }
}

export function openNotificationSettings(): boolean {
  try {
    return native?.openNotificationSettings() ?? false;
  } catch {
    return false;
  }
}

/** iOS: ask for the short finishing time before suspending. */
export function beginGrace(): void {
  native?.beginGrace().catch(() => {});
}

export function endGrace(): void {
  native?.endGrace().catch(() => {});
}

/** The notification's Disconnect all button. */
export function addDisconnectAllListener(cb: () => void): () => void {
  if (!native) return () => {};
  const sub = native.addListener("onDisconnectAll", cb);
  return () => sub.remove();
}
