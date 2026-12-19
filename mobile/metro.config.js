const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// Learning rules and hooks shared with the web client. Avoid watching the entire repository.
config.watchFolders = [...new Set([...config.watchFolders, path.resolve(__dirname, "../lib"), path.resolve(__dirname, "../content/course/mini-courses")])];
// Resolve dependencies of shared hooks from the Expo project.
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules"), ...config.resolver.nodeModulesPaths];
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
