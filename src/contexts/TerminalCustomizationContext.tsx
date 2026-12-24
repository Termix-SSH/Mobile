import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { systemLogger } from "@/core/log/logger";
import { TerminalConfig } from "@/types";
import { MOBILE_DEFAULT_TERMINAL_CONFIG } from "@/constants/terminal-config";

const STORAGE_KEY = "terminalConfig";

interface TerminalCustomizationContextType {
  config: Partial<TerminalConfig>;
  /** Shows right away. Rejects when it could not be saved. */
  updateConfig: (updates: Partial<TerminalConfig>) => Promise<void>;
  resetConfig: () => Promise<void>;
}

const TerminalCustomizationContext = createContext<
  TerminalCustomizationContextType | undefined
>(undefined);

export const TerminalCustomizationProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [config, setConfig] = useState<Partial<TerminalConfig>>(
    MOBILE_DEFAULT_TERMINAL_CONFIG,
  );
  // Two changes in a row both count, also before the next render.
  const latest = useRef(config);

  const show = useCallback((next: Partial<TerminalConfig>) => {
    latest.current = next;
    setConfig(next);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored) {
          show({ ...MOBILE_DEFAULT_TERMINAL_CONFIG, ...JSON.parse(stored) });
        }
      })
      .catch((error) =>
        systemLogger.error("Failed to load terminal configuration", error),
      );
  }, [show]);

  const save = useCallback(
    async (next: Partial<TerminalConfig>) => {
      show(next);
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        systemLogger.error("Failed to save terminal configuration", error);
        throw error;
      }
    },
    [show],
  );

  const value = useMemo(
    () => ({
      config,
      updateConfig: (updates: Partial<TerminalConfig>) =>
        save({ ...latest.current, ...updates }),
      resetConfig: () => save(MOBILE_DEFAULT_TERMINAL_CONFIG),
    }),
    [config, save],
  );

  return (
    <TerminalCustomizationContext.Provider value={value}>
      {children}
    </TerminalCustomizationContext.Provider>
  );
};

export const useTerminalCustomization = () => {
  const context = useContext(TerminalCustomizationContext);
  if (!context) {
    throw new Error(
      "useTerminalCustomization must be used within a TerminalCustomizationProvider",
    );
  }
  return context;
};
