import React, { useEffect, useMemo } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import {
  InstrumentSerif_400Regular,
  InstrumentSerif_400Regular_Italic,
} from "@expo-google-fonts/instrument-serif";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from "@expo-google-fonts/jetbrains-mono";
import {
  Archivo_400Regular,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_900Black,
} from "@expo-google-fonts/archivo";
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from "@expo-google-fonts/outfit";
import { AuthProvider, useMandarioAuth } from "@/auth/AuthProvider";
import { PAPER_THEME } from "@/theme/tokens";

// Keep the single native launch screen until the router has a laid-out root.
// No JS splash, minimum display time, or exit motion (including on Android).
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: false, duration: 0 });
let launchDismissed = false;
function onFirstLayout() {
  if (launchDismissed) return;
  SplashScreen.hide();
  launchDismissed = true;
}

function AccountQueries({ children }: { children: React.ReactNode }) {
  const { userId } = useMandarioAuth();
  const client = useMemo(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  }), [userId]);
  return <QueryClientProvider key={userId ?? "guest"} client={client}>{children}</QueryClientProvider>;
}

export default function RootLayout() {
  const [fontTimeout, setFontTimeout] = React.useState(false);
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
    Archivo_400Regular,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_900Black,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  // A failed or stalled font download must never hold the native splash open.
  const ready = fontsLoaded || Boolean(fontError) || fontTimeout;
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setFontTimeout(true), 4000);
    return () => clearTimeout(timer);
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: PAPER_THEME.bg }} onLayout={onFirstLayout}>
      <SafeAreaProvider>
        <AuthProvider>
          <AccountQueries>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="(auth)/sign-in"
                options={{ presentation: "modal" }}
              />
              <Stack.Screen
                name="(auth)/sign-up"
                options={{ presentation: "modal" }}
              />
            </Stack>
          </AccountQueries>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
