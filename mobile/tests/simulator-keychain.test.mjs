import assert from "node:assert/strict";
import { test } from "node:test";
import setup from "../scripts/withSimulatorKeychain.js";

test("Keychain entitlements apply only to the Mandario simulator Debug configuration", () => {
  const ordinary = { PRODUCT_BUNDLE_IDENTIFIER: '"com.mandario.app"', CODE_SIGN_ENTITLEMENTS: "Mandario/Mandario.entitlements" };
  const debug = { ...ordinary };
  const release = { ...ordinary };
  const other = { PRODUCT_BUNDLE_IDENTIFIER: "com.unrelated.app" };
  setup.setSimulatorEntitlement({ pbxXCBuildConfigurationSection: () => ({
    debug: { name: "Debug", buildSettings: debug },
    release: { name: "Release", buildSettings: release },
    other: { name: "Debug", buildSettings: other },
  }) }, "com.mandario.app", "Mandario", "TESTTEAM01");
  assert.equal(debug['"CODE_SIGN_ENTITLEMENTS[sdk=iphonesimulator*]"'], "Mandario/MandarioSimulator.entitlements");
  assert.equal(debug['"DEVELOPMENT_TEAM[sdk=iphonesimulator*]"'], "TESTTEAM01");
  assert.equal(debug.CODE_SIGN_ENTITLEMENTS, ordinary.CODE_SIGN_ENTITLEMENTS);
  assert.deepEqual(release, ordinary);
  assert.deepEqual(other, { PRODUCT_BUNDLE_IDENTIFIER: "com.unrelated.app" });
  assert.match(setup.entitlements, /<key>application-identifier<\/key>/);
  assert.doesNotMatch(setup.entitlements, /keychain-access-groups|application-groups/);
});
