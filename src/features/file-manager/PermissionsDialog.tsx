import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, KeyCap, Sheet, SheetBody, Text } from "@/ui";
import { t } from "@/i18n";

type Bit = "r" | "w" | "x";
const CLASSES = ["owner", "group", "other"] as const;
const BITS: Bit[] = ["r", "w", "x"];
const CLASS_LABEL = {
  owner: t("fileManager.propertiesView.owner"),
  group: t("fileManager.propertiesView.group"),
  other: t("fileManager.permissionsDialog.others"),
};
const BIT_LABEL: Record<Bit, string> = {
  r: t("fileManager.permissionsDialog.read"),
  w: t("fileManager.permissionsDialog.write"),
  x: t("fileManager.permissionsDialog.run"),
};
const BIT_VALUE: Record<Bit, number> = { r: 4, w: 2, x: 1 };

/** Parse a permissions string (octal "755" or symbolic "rwxr-xr-x") to 3 digits. */
function parsePermissions(perms?: string): [number, number, number] {
  if (!perms) return [7, 5, 5];
  const octal = perms.match(/([0-7])([0-7])([0-7])\s*$/);
  if (octal) {
    return [Number(octal[1]), Number(octal[2]), Number(octal[3])];
  }
  // Symbolic: take the last 9 chars (rwxrwxrwx), ignoring the type char.
  const sym = perms.replace(/[^rwx-]/g, "");
  const tail = sym.slice(-9);
  if (tail.length === 9) {
    const calc = (g: string) =>
      (g[0] === "r" ? 4 : 0) + (g[1] === "w" ? 2 : 0) + (g[2] === "x" ? 1 : 0);
    return [
      calc(tail.slice(0, 3)),
      calc(tail.slice(3, 6)),
      calc(tail.slice(6, 9)),
    ];
  }
  return [7, 5, 5];
}

/**
 * chmod editor. Shows owner/group/other read/write/execute toggles plus the
 * resulting octal, and calls onApply with the 3-digit octal string.
 */
export function PermissionsDialog({
  visible,
  fileName,
  permissions,
  onClose,
  onApply,
}: {
  visible: boolean;
  fileName: string;
  permissions?: string;
  onClose: () => void;
  onApply: (octal: string) => void;
}) {
  const [digits, setDigits] = useState<[number, number, number]>([7, 5, 5]);

  useEffect(() => {
    if (visible) setDigits(parsePermissions(permissions));
  }, [visible, permissions]);

  const has = (idx: number, bit: Bit) => (digits[idx] & BIT_VALUE[bit]) !== 0;
  const toggle = (idx: number, bit: Bit) => {
    setDigits((prev) => {
      const next: [number, number, number] = [...prev] as any;
      next[idx] = next[idx] ^ BIT_VALUE[bit];
      return next;
    });
  };

  const octal = digits.join("");

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onClose}
      title={t("fileManager.permissionsDialog.permissions")}
      description={fileName}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onClose}>
            {t("fileManager.permissionsDialog.cancel")}
          </Button>
          <Button className="flex-1" onPress={() => onApply(octal)}>
            {t("fileManager.permissionsDialog.apply", { octal })}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <View className="gap-3">
          {CLASSES.map((cls, idx) => (
            <View key={cls} className="flex-row items-center gap-2">
              <Text className="w-1/5 text-normal">{CLASS_LABEL[cls]}</Text>
              {BITS.map((bit) => (
                <KeyCap
                  key={bit}
                  size="large"
                  className="flex-1"
                  label={BIT_LABEL[bit]}
                  spoken={`${CLASS_LABEL[cls]}, ${BIT_LABEL[bit]}`}
                  active={has(idx, bit)}
                  onPress={() => toggle(idx, bit)}
                />
              ))}
            </View>
          ))}
        </View>
      </SheetBody>
    </Sheet>
  );
}
