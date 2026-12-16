declare module "expo-router" {
  import type React from "react";
  export type Href = string | { pathname: string; params?: Record<string, string | number | undefined> };
  export const Redirect: React.FC<{ href: Href }>;
  export function useRouter(): {
    push: (href: Href) => void;
    replace: (href: Href) => void;
    dismissTo: (href: Href) => void;
    back: () => void;
    canGoBack: () => boolean;
  };
  export function usePathname(): string;
  export function useLocalSearchParams<T extends Record<string, string | string[] | undefined> = Record<string, string>>(): T;
  export const Stack: React.FC<{ screenOptions?: Record<string, unknown>; children?: React.ReactNode }> & {
    Screen: React.FC<{ name: string; options?: Record<string, unknown> }>;
  };
  export const Tabs: React.FC<{
    tabBar?: (props: import("@react-navigation/bottom-tabs").BottomTabBarProps) => React.ReactNode;
    screenOptions?: ((props: { route: { name: string } }) => Record<string, unknown>) | Record<string, unknown>;
    screenListeners?: Record<string, () => void>;
    children?: React.ReactNode;
  }> & {
    Screen: React.FC<{
      name: string;
      options?: {
        title?: string;
        tabBarIcon?: (props: { color: string; size: number; focused: boolean }) => React.ReactNode;
      };
    }>;
  };
}

declare module "@clerk/clerk-expo" {
  import type React from "react";
  export const ClerkProvider: React.FC<{
    publishableKey: string;
    tokenCache?: {
      getToken: (key: string) => Promise<string | null>;
      saveToken: (key: string, value: string) => Promise<void>;
    };
    children?: React.ReactNode;
  }>;
  export function useAuth(): {
    isLoaded: boolean;
    isSignedIn: boolean | undefined;
    userId: string | null | undefined;
    getToken: () => Promise<string | null>;
    signOut: () => Promise<void>;
  };
  export function useUser(): {
    user: {
      id: string;
      hasImage: boolean;
      imageUrl: string;
      firstName?: string | null;
      fullName?: string | null;
      lastName?: string | null;
      primaryEmailAddress?: { emailAddress: string } | null;
      update: (profile: { firstName?: string; lastName?: string }) => Promise<unknown>;
    } | null | undefined;
  };
  export function useSSO(): {
    startSSOFlow: (params: { strategy: "oauth_google"; redirectUrl: string }) => Promise<{
      authSessionResult?: { type: string } | null;
      createdSessionId?: string | null;
      setActive?: (params: { session: string }) => Promise<void>;
    }>;
  };
  type SignInAttempt = import("@clerk/types").SignInResource;
  export function useSignIn(): {
    isLoaded: boolean;
    signIn: {
      create: (params: { strategy: "password"; identifier: string; password: string } | { strategy: "email_code"; identifier: string }) => Promise<SignInAttempt>;
    };
    setActive: (params: { session?: string | null }) => Promise<void>;
  };
  export function useSignUp(): {
    isLoaded: boolean;
    signUp: {
      create: (params: { emailAddress: string; password: string }) => Promise<unknown>;
      prepareEmailAddressVerification: (params: { strategy: string }) => Promise<unknown>;
      attemptEmailAddressVerification: (params: { code: string }) => Promise<{ status: string; createdSessionId?: string | null }>;
    };
    setActive: (params: { session?: string | null }) => Promise<void>;
  };
}

declare module "react-native-safe-area-context" {
  import type React from "react";
  export const SafeAreaProvider: React.FC<{ children?: React.ReactNode }>;
  export function useSafeAreaInsets(): { top: number; bottom: number; left: number; right: number };
}

declare module "expo-image" {
  import type React from "react";
  import type { StyleProp, ImageStyle } from "react-native";
  export const Image: React.FC<{
    source: string | number | { uri: string; headers?: Record<string, string> };
    style?: StyleProp<ImageStyle>;
    cachePolicy?: "none" | "disk" | "memory" | "memory-disk";
    testID?: string;
    accessible?: boolean;
    ref?: React.Ref<{ startAnimating: () => Promise<void>; stopAnimating: () => Promise<void> }>;
    autoplay?: boolean;
    onLoad?: (event: { source: { isAnimated?: boolean } }) => void;
    contentPosition?: { left?: `${number}%`; top?: `${number}%` } | "center" | "top" | "bottom" | "left" | "right";
    contentFit?: "cover" | "contain" | "fill" | "none" | "scale-down";
    accessibilityLabel?: string;
    onError?: (event: { error: string }) => void;
  }>;
}

declare module "expo-video" {
  import type React from "react";
  import type { StyleProp, ViewStyle } from "react-native";
  export type VideoPlayer = {
    loop: boolean;
    muted: boolean;
    play: () => void;
    pause: () => void;
  };
  export function useVideoPlayer(
    source: string | { uri: string },
    setup?: (player: VideoPlayer) => void,
  ): VideoPlayer;
  export const VideoView: React.FC<{
    player: VideoPlayer;
    style?: StyleProp<ViewStyle>;
    contentFit?: "cover" | "contain" | "fill";
    nativeControls?: boolean;
    onFirstFrameRender?: () => void;
  }>;
}

declare module "@react-native-async-storage/async-storage" {
  const AsyncStorage: {
    getAllKeys(): Promise<readonly string[]>;
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  };
  export default AsyncStorage;
}
