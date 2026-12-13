const { withPodfile } = require("expo/config-plugins");

// Xcode 27 rejects legacy deployment targets, including resource bundles.
module.exports = (config) => withPodfile(config, (mod) => {
  const file = mod.modResults;
  const hook = /react_native_post_install\([\s\S]*?\n    \)/;
  const marker = "# Mandario iOS minimum";
  if (file.contents.includes(marker)) return mod;
  if (!hook.test(file.contents)) throw new Error("Missing CocoaPods post_install hook");
  file.contents = file.contents.replace(hook, `$&
    ${marker}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build|
        # fmt 11's consteval format strings fail under Apple Clang in C++20 mode.
        build.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17' if target.name == 'fmt'
        version = build.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if version && Gem::Version.new(version) < Gem::Version.new('15.1')
          build.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end
`);
  return mod;
});
