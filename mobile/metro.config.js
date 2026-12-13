const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// Pure learning rules shared with the web client. Avoid watching the entire repository.
config.watchFolders = [...new Set([...config.watchFolders, require("node:path").resolve(__dirname, "../lib")])];
config.resolver.unstable_enablePackageExports = false;

if (process.env.MANDARIO_WEB_DEV_ORIGIN) {
  const { webDev } = require("./scripts/web-dev.cjs");
  const enhance = config.server.enhanceMiddleware;
  config.server.enhanceMiddleware = (middleware, server) =>
    webDev(
      process.env.MANDARIO_WEB_DEV_ORIGIN,
      enhance ? enhance(middleware, server) : middleware,
    );
}

module.exports = config;
