import { useEffect, useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Button, Sheet, SheetBody, Text } from "@/ui";
import { SPACE } from "@/constants/tokens";
import { t } from "@/i18n";

const CAMERA = 420;

/** Scans one QR code and hands its text back. */
export function ScanSheet({
  visible,
  onClose,
  onScanned,
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (text: string) => void;
}) {
  const [permission, request] = useCameraPermissions();
  const { width, height } = useWindowDimensions();
  // The sheet is wider than it may be tall on a tablet or sideways.
  const side = Math.min(CAMERA, height / 2, width - 2 * SPACE[3]);
  const done = useRef(false);
  useEffect(() => {
    if (visible) done.current = false;
  }, [visible]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("hostTransfer.scanSheet.scanAHostCode")}
      description={t("hostTransfer.scanSheet.pointTheCameraAtA")}
    >
      <SheetBody>
        {!permission ? null : !permission.granted ? (
          <View className="gap-3">
            <Text className="text-small text-fg-dim">
              {t("hostTransfer.scanSheet.termixNeedsTheCameraTo")}
            </Text>
            <Button onPress={() => void request()}>
              {t("hostTransfer.scanSheet.allowTheCamera")}
            </Button>
          </View>
        ) : (
          <View
            testID="scan-camera"
            className="self-center overflow-hidden rounded-control"
            style={{ width: side, height: side }}
          >
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (done.current || !data) return;
                done.current = true;
                onScanned(data);
              }}
            />
          </View>
        )}
      </SheetBody>
    </Sheet>
  );
}
