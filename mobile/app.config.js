// Expo's development dotenv module can retain localhost from mobile/.env.local.
// Carry the device launcher's public web settings in this session's manifest.
module.exports = ({ config }) => {
  const hosted = process.env.NODE_ENV === "development" || process.env.MANDARIO_DEVICE_WEB
    ? require("./scripts/hosted-settings.cjs")()
    : undefined;
  const origin = hosted?.origin || (process.env.MANDARIO_DEVICE_WEB ? process.env.EXPO_PUBLIC_API_URL : undefined);
  if (!origin) return config;
  return {
    ...config,
    extra: {
      ...config.extra,
      deviceWeb: {
        origin,
        video: process.env.EXPO_PUBLIC_MANDARIO_HSK_VIDEO_URL,
        clerk: hosted?.clerk || process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
      },
    },
  };
};
