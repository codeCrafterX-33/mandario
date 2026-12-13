const { withAppDelegate } = require("expo/config-plugins");

// Expo 53 creates the React Native window in AppDelegate. Attach that same
// window to the single scene so Expo's dev launcher retains its controller.
module.exports = (config) => withAppDelegate(config, (mod) => {
  const file = mod.modResults;
  if (file.contents.includes("class MandarioSceneDelegate")) return mod;
  if (file.language !== "swift") throw new Error("Expected Swift AppDelegate");
  file.contents += `
class MandarioSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
             options connectionOptions: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene,
          let delegate = UIApplication.shared.delegate as? AppDelegate,
          let window = delegate.window else { return }
    self.window = window
    window.windowScene = scene
    window.makeKeyAndVisible()
    self.scene(scene, openURLContexts: connectionOptions.urlContexts)
    for activity in connectionOptions.userActivities {
      self.scene(scene, continue: activity)
    }
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    guard let delegate = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in contexts {
      _ = delegate.application(.shared, open: context.url, options: [
        .openInPlace: context.options.openInPlace,
        .sourceApplication: context.options.sourceApplication as Any
      ])
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    guard let delegate = UIApplication.shared.delegate as? AppDelegate else { return }
    _ = delegate.application(.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
`;
  return mod;
});
