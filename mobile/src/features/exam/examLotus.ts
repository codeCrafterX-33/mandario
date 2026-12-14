import { Asset } from "expo-asset";
import { Image, type ImageURISource } from "react-native";

export const lotusAsset: number = require("../../../assets/exam-start-lotus.png");
let local: ImageURISource | undefined;
let warming: Promise<number | ImageURISource> | undefined;

// Installed apps can use the packaged drawable immediately. A Metro require
// resolves to a network URL, even when the file is part of the project.
export function currentExamLotus() {
  return /^https?:/.test(Image.resolveAssetSource(lotusAsset).uri) ? local : lotusAsset;
}

// The decoded PNG exceeds iOS RN's per-image cache cap. Share Expo's local
// content-addressed file across the directory, overview and instructions.
export function warmExamLotus() {
  const available = currentExamLotus();
  if (available) return Promise.resolve(available);
  return warming ??= Promise.resolve()
    .then(() => Asset.fromModule(lotusAsset).downloadAsync())
    .then(({ localUri }) => {
      if (!localUri?.startsWith("file:")) return lotusAsset;
      local = { uri: localUri };
      return local;
    })
    .catch(() => lotusAsset)
    .finally(() => { warming = undefined; });
}

export function forgetExamLotus(source: number | ImageURISource) {
  // iOS may evict a cached file while the app is suspended.
  if (source === local) local = undefined;
}
