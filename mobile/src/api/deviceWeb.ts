import Constants from "expo-constants";

export const deviceWeb: {origin?: string; video?: string; clerk?: string} | undefined =
  __DEV__ ? Constants.expoConfig?.extra?.deviceWeb : undefined;
