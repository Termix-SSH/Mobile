import { t } from "@/i18n";

const NAMES: Record<string, string> = {
  ssh: "SSH",
  docker: "Docker",
  telnet: "Telnet",
  rdp: "RDP",
  vnc: "VNC",
  ard: "Apple Remote Desktop",
  rustdesk: "RustDesk",
  local: t("sessionRecording.types.local"),
  serial: t("sessionRecording.types.serial"),
};

export const RECORDING_TYPES = Object.keys(NAMES);

export const typeName = (protocol: string) =>
  NAMES[protocol] ?? protocol.toUpperCase();

/** Milliseconds as 1:05 or 2:01:05. */
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes}:${two(seconds % 60)}`
    : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`;
}
