import ExpoModulesCore
import ImageIO
import UIKit

public final class MandarioGlassModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MandarioGlass")

    // The previous development client only exposed a background material.
    // A capability check keeps downloading new JS safe on that binary, too.
    Constant("supportsSystemTabs") {
      #if compiler(>=6.2)
      if #available(iOS 26.0, *) { return true }
      #endif
      return false
    }
    Constant("supportsProfileAvatar") { true }

    View(MandarioSystemTabsView.self) {
      Events("onTabSelect", "onTabHeightChange")

      Prop("items") { (view, items: [[String: String]]) in
        view.items = items
      }
      Prop("profileAvatarUrl") { (view, url: String?) in
        view.profileAvatarUrl = url
      }
      Prop("selection") { (view, selection: [String: String]) in
        view.requestedTab = selection["name"]
      }
      Prop("dark") { (view, dark: Bool) in
        view.controller.overrideUserInterfaceStyle = dark ? .dark : .light
      }
      Prop("activeTint") { (view, color: UIColor) in
        view.controller.tabBar.tintColor = color
      }
      OnViewDidUpdateProps { view in
        view.syncTabs()
      }
    }
  }
}

final class MandarioTabController: UITabBarController {
  var heightDidChange: ((CGFloat) -> Void)?
  private var lastHeight: CGFloat = 0

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    guard view.window != nil, !tabBar.bounds.isEmpty else { return }
    let height = ceil(view.bounds.maxY - tabBar.convert(tabBar.bounds, to: view).minY)
    guard height > 0, height < view.bounds.height, height != lastHeight else { return }
    lastHeight = height
    heightDidChange?(height)
  }
}

// UIKit owns the whole bar: its tabs, gesture tracking, accessibility, material
// and selection lens. Expo Router still owns the five scenes immediately behind
// it so navigating by link and switching tabs share the same mounted screens.
final class MandarioSystemTabsView: ExpoView, UITabBarControllerDelegate {
  let controller = MandarioTabController()
  let onTabSelect = EventDispatcher()
  let onTabHeightChange = EventDispatcher()
  var items: [[String: String]] = []
  var requestedTab: String?
  var profileAvatarUrl: String?
  private var installedItems: [[String: String]] = []
  private var installedAvatarUrl: String?
  private var avatarTask: Task<Void, Never>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    controller.delegate = self
    controller.overrideUserInterfaceStyle = .light
    if #available(iOS 18.0, *) {
      controller.mode = .tabBar
      // Keep the bar at the bottom even when the host is an iPad window.
      controller.traitOverrides.horizontalSizeClass = .compact
    }
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      controller.tabBarMinimizeBehavior = .never
    }
    #endif
    controller.heightDidChange = { [weak self] height in
      self?.onTabHeightChange(["height": height])
    }
  }

  deinit {
    avatarTask?.cancel()
  }

  func syncTabs() {
    guard #available(iOS 18.0, *) else { return }
    let replacingTabs = items != installedItems
    if replacingTabs {
      let tabs: [UITab] = items.compactMap { item in
        guard let name = item["name"], let title = item["title"], let symbol = item["symbol"] else { return nil }
        let tab = UITab(title: title, image: UIImage(systemName: symbol), identifier: name) { _ in
          let scene = UIViewController()
          scene.view.backgroundColor = .clear
          scene.view.isUserInteractionEnabled = false
          scene.view.accessibilityElementsHidden = true
          return scene
        }
        tab.preferredPlacement = .fixed
        return tab
      }
      controller.setTabs(tabs, animated: false)
      installedItems = items
    }
    if replacingTabs || profileAvatarUrl != installedAvatarUrl {
      installedAvatarUrl = profileAvatarUrl
      updateProfileAvatar()
    }
    // Only act on a new router command, not when a layout update arrives
    // while the finger is tracking the system selection indicator.
    if let name = requestedTab, controller.selectedTab?.identifier != name,
       let tab = controller.tabs.first(where: { $0.identifier == name }) {
      controller.selectedTab = tab
    }
    requestedTab = nil
  }

  // Change only the image, never the UITab instance or selection. The original
  // symbol is also the immediate fallback during an account switch or failure.
  @available(iOS 18.0, *)
  private func updateProfileAvatar() {
    avatarTask?.cancel()
    avatarTask = nil
    guard let tab = controller.tabs.first(where: { $0.identifier == "profile" }),
          let symbol = installedItems.first(where: { $0["name"] == "profile" })?["symbol"] else { return }
    tab.image = UIImage(systemName: symbol)
    guard let url = TabPortrait.url(profileAvatarUrl) else { return }
    avatarTask = Task { @MainActor [weak tab] in
      guard let photo = try? await TabPortrait.load(url), !Task.isCancelled else { return }
      tab?.image = TabPortrait.icon(photo)
    }
  }

  @available(iOS 18.0, *)
  func tabBarController(_ tabBarController: UITabBarController, didSelectTab selectedTab: UITab, previousTab: UITab?) {
    onTabSelect(["name": selectedTab.identifier])
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    guard window != nil, let host = reactViewController() else {
      if controller.parent != nil {
        controller.willMove(toParent: nil)
        controller.view.removeFromSuperview()
        controller.removeFromParent()
      }
      return
    }
    guard controller.parent == nil else { return }
    host.addChild(controller)
    controller.view.backgroundColor = .clear
    controller.view.frame = bounds
    controller.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    addSubview(controller.view)
    controller.didMove(toParent: host)
  }

  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    // Let touches outside the bar fall through to the real React scenes.
    let bar = controller.tabBar
    guard bar.window != nil, bar.convert(bar.bounds, to: self).contains(point) else { return nil }
    return super.hitTest(point, with: event)
  }
}

// A small, in-memory thumbnail only. Never send account cookies, persist an
// avatar to disk, or decode a full-resolution camera image on the UI thread.
private final class TabPortrait: NSObject, URLSessionTaskDelegate {
  private static let byteLimit = 5 * 1024 * 1024

  static func url(_ value: String?) -> URL? {
    guard let value, value.utf8.count <= 8192,
          let url = URL(string: value), url.scheme?.lowercased() == "https",
          url.host?.isEmpty == false, url.user == nil, url.password == nil,
          url.port == nil || url.port == 443 else { return nil }
    return url
  }

  func urlSession(_ session: URLSession, task: URLSessionTask,
                  willPerformHTTPRedirection response: HTTPURLResponse,
                  newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
    completionHandler(Self.url(request.url?.absoluteString) == nil ? nil : request)
  }

  static func load(_ url: URL) async throws -> CGImage? {
    let config = URLSessionConfiguration.ephemeral
    config.urlCache = nil
    config.httpCookieStorage = nil
    config.urlCredentialStorage = nil
    config.timeoutIntervalForResource = 15
    let session = URLSession(configuration: config)
    defer { session.invalidateAndCancel() }
    let (bytes, response) = try await session.bytes(from: url, delegate: TabPortrait())
    guard (response as? HTTPURLResponse)?.statusCode == 200,
          response.mimeType?.hasPrefix("image/") == true,
          response.expectedContentLength <= byteLimit else { return nil }
    var data = Data()
    for try await byte in bytes {
      guard data.count < byteLimit else { return nil }
      data.append(byte)
    }
    try Task.checkCancellation()
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let width = properties[kCGImagePropertyPixelWidth] as? Int,
          let height = properties[kCGImagePropertyPixelHeight] as? Int,
          (1...16384).contains(width), (1...16384).contains(height),
          width * height <= 64_000_000 else { return nil }
    return CGImageSourceCreateThumbnailAtIndex(source, 0, [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
      kCGImageSourceThumbnailMaxPixelSize: 256,
    ] as CFDictionary)
  }

  @MainActor
  static func icon(_ photo: CGImage) -> UIImage {
    let diameter: CGFloat = 24
    let rect = CGRect(x: 0, y: 0, width: diameter, height: diameter)
    let image = UIImage(cgImage: photo)
    let scale = diameter / min(image.size.width, image.size.height)
    let width = image.size.width * scale, height = image.size.height * scale
    return UIGraphicsImageRenderer(size: rect.size).image { _ in
      UIBezierPath(ovalIn: rect).addClip()
      image.draw(in: CGRect(x: (diameter - width) / 2, y: (diameter - height) / 2, width: width, height: height))
    }.withRenderingMode(.alwaysOriginal)
  }
}
