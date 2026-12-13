# Mandario on an iPhone

Use a trusted Wi-Fi network shared by the Mac and phone. Metro serves the development bundle. Set `EXPO_PUBLIC_API_URL=https://mandario.joincampusly.tech` in `mobile/.env.development.local` for direct HTTPS requests to the hosted site. This requires the mobile API routes on that deployment. For hosted sign-in set the matching public Clerk publishable key in `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the same ignored file. Hosted sessions use live learner data. Remove both overrides for local testing with test accounts. Run these commands from the repository root with Node 22 (`nvm use`).

1. Only for local HTTP backend testing, remove the hosted override and start the web app with `npm run dev`. The device launcher reads the root public app URL, Clerk publishable key and optional HSK video URL. It forwards local media and mobile requests through Metro on trusted Wi-Fi. Keep the web server running.
2. Connect and unlock the iPhone, trust the Mac and enable Developer Mode under Settings → Privacy & Security. In a second terminal run `npm --prefix mobile run ios:device` to open the Xcode workspace and start Metro. Select your physical phone in Xcode, choose your team under Signing & Capabilities and press Command-R.
3. Allow local network access on the iPhone. Open Mandario and scan the Expo development server QR code with Camera if it does not connect automatically.

For later sessions run `npm --prefix mobile run dev:device`. Restart after changing networks or public web settings. The default Metro port is 8082. Set MANDARIO_INTERFACE for a network interface other than en0. Release builds use EXPO_PUBLIC_API_URL for the deployed HTTPS web origin and EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY for its matching Clerk instance. The development bridge is excluded from release builds.

## Home particle animation

The homepage bundles its WebGL document locally and does not load the live site.
After changing the shared particle shaders or embedded renderer, run
`npm run litho:native` from the repository root and keep the generated document
with the change. CI checks that it matches its sources.

The WebGL layer needs a development build with the Expo-matched
`react-native-webview` module. Older builds and devices where WebGL is
unavailable use the SVG version. The app also uses a static SVG when Reduce
Motion is enabled. Reloading JavaScript alone cannot add the native module. Development builds try WebGL automatically; staging/release builds keep the SVG unless started with `EXPO_PUBLIC_MANDARIO_HOME_WEBGL=1`. Leave that flag off for production until real iOS and Android devices pass the motion and performance check.

## Web-to-mobile parity check

Use a test account and the same published curriculum on the app and responsive
web. Do not use a real learner’s timed attempt or note as a test fixture.

1. **Learn:** Confirm the same next study action and quick review for a learner
   partway through an HSK unit. The correct book should open at that lesson;
   a normal-motion cover opens before navigation. Keep the app’s tabs below
   the book visible. With Reduce Motion on, navigation must not wait for a turn.
2. **Exam:** Try to submit with unanswered items and to leave listening review
   early. Cancel each, then confirm. Verify that changes made in two test
   clients can be reconciled by answer, and expiry is not delayed by a dialog.
3. **Practice:** Start a timed HSK 6 writing task, background the app and
   resume. Confirm the draft survives without extending its deadlines. In
   Listening, check that skipping cannot earn independent credit. In Character
   Lab, trace a wrong path with the correct endpoints; it should not pass.
4. **Motion:** On physical iOS and Android, compare signed-in and guest Home,
   cover turns, Logan feedback, notebook turns and vocabulary cards against
   the web at phone widths. Test normal and reduced motion, then
   background/foreground. Keep the WebGL release flag off if either device
   shows blank/flickering frames or obvious sustained slowdown.
