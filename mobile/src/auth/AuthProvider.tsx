import {deviceWeb} from "@/api/deviceWeb";
import React, { createContext, useContext, useMemo } from "react";
import { ClerkProvider, useAuth as useClerkAuth, useUser } from "@clerk/clerk-expo";
import * as SecureStore from "expo-secure-store";

// Keep the Clerk client token available between requests, including when the
// OS keychain cannot persist it (for example, unsigned simulator builds).
// Keep the local test session separate when switching to hosted sign-in.
const storageKey = (key: string) => publishableKey?.startsWith("pk_live_") ? "live." + key : key;
const currentTokens = new Map<string, string | null>();
const tokenCache = {
  async getToken(key: string) {
    if (currentTokens.has(key)) return currentTokens.get(key) ?? null;
    try {
      const persisted = await SecureStore.getItemAsync(storageKey(key));
      return currentTokens.has(key) ? currentTokens.get(key) ?? null : persisted;
    } catch {
      return currentTokens.get(key) ?? null;
    }
  },
  async saveToken(key: string, value: string) {
    currentTokens.set(key, value);
    await SecureStore.setItemAsync(storageKey(key), value).catch(() => {});
  },
  async clearToken(key: string) {
    currentTokens.set(key, null);
    await SecureStore.deleteItemAsync(storageKey(key)).catch(() => {});
  },
};

export type MandarioAuthState = {
  isConfigured: boolean;
  isPreviewMode: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  firstName: string | null;
  email: string | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<MandarioAuthState>({
  isConfigured: false,
  isPreviewMode: true,
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  firstName: null,
  email: null,
  getToken: async () => null,
  signOut: async () => {},
});

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken, signOut } = useClerkAuth();
  const { user } = useUser();

  const value = useMemo<MandarioAuthState>(
    () => ({
      isConfigured: true,
      isPreviewMode: !isSignedIn,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      firstName: user?.firstName ?? null,
      email: user?.primaryEmailAddress?.emailAddress ?? null,
      getToken: async () => {
        try {
          return await getToken();
        } catch {
          return null;
        }
      },
      signOut: async () => {
        await signOut();
      },
    }),
    [isLoaded, isSignedIn, userId, user, getToken, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const publishableKey = deviceWeb?.clerk || process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!publishableKey) {
    return (
      <AuthContext.Provider
        value={{
          isConfigured: false,
          isPreviewMode: true,
          isLoaded: true,
          isSignedIn: false,
          userId: null,
          firstName: null,
          email: null,
          getToken: async () => null,
          signOut: async () => {},
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
}

export function useMandarioAuth() {
  return useContext(AuthContext);
}
