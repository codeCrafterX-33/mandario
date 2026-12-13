const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const simulatorSigning = "CODE_SIGN_ENTITLEMENTS[sdk=iphonesimulator*]";
const entitlementFile = "MandarioSimulator.entitlements";
const entitlements = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>application-identifier</key>
  <string>$(DEVELOPMENT_TEAM).$(PRODUCT_BUNDLE_IDENTIFIER)</string>
</dict>
</plist>
`;

// The simulator needs its own Debug entitlement set. Hardware and Release
// builds still use the signing entitlements selected by Xcode and Apple.
function setSimulatorEntitlement(project, bundleIdentifier, projectName, team) {
  for (const value of Object.values(project.pbxXCBuildConfigurationSection())) {
    const settings = value?.buildSettings;
    if (value?.name !== "Debug" || settings?.PRODUCT_BUNDLE_IDENTIFIER?.replaceAll('"', "") !== bundleIdentifier) continue;
    const key = `"${simulatorSigning}"`;
    settings[key] = `${projectName}/${entitlementFile}`;
    if (/^[A-Z0-9]{10}$/.test(team ?? "")) settings['"DEVELOPMENT_TEAM[sdk=iphonesimulator*]"'] = team;
  }
}

module.exports = function withSimulatorKeychain(config) {
  const bundleIdentifier = config.ios?.bundleIdentifier;
  config = withDangerousMod(config, ["ios", async mod => {
    const folder = path.join(mod.modRequest.platformProjectRoot, mod.modRequest.projectName);
    await fs.promises.mkdir(folder, { recursive: true });
    await fs.promises.writeFile(path.join(folder, entitlementFile), entitlements);
    return mod;
  }]);
  return withXcodeProject(config, mod => {
    setSimulatorEntitlement(mod.modResults, bundleIdentifier, mod.modRequest.projectName, process.env.MANDARIO_SIMULATOR_TEAM_ID);
    return mod;
  });
};
module.exports.entitlements = entitlements;
module.exports.setSimulatorEntitlement = setSimulatorEntitlement;
