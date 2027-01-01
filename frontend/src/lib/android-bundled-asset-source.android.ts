import { Asset } from "expo-asset";

type ResolvedAsset = {
  uri: string;
  width?: number;
  height?: number;
  scale: number;
};

type AssetResolver = {
  asset: Parameters<typeof Asset.fromMetadata>[0];
  defaultAsset(): ResolvedAsset;
  fromSource(uri: string): ResolvedAsset;
  resourceIdentifierWithoutScale(): ResolvedAsset;
};

const androidResources = "file:///android_res/";
const drawableResource = /^file:\/\/\/android_res\/drawable(?:-[a-z0-9-]+)?\/([a-z_][a-z0-9_]*)(?:\.[a-z0-9]+)?$/i;

if (!__DEV__) {
  type Transformer = (resolver: AssetResolver) => ResolvedAsset;
  type NativeResolver = { setCustomSourceTransformer?: (transform: Transformer) => void };
  const source = require("react-native/Libraries/Image/resolveAssetSource") as NativeResolver & {
    default?: NativeResolver;
  };
  const setCustomSourceTransformer = source.default?.setCustomSourceTransformer ?? source.setCustomSourceTransformer;

  setCustomSourceTransformer?.((resolver) => {
    if (!resolver.asset.fileHashes?.length) return resolver.defaultAsset();

    try {
      const asset = Asset.fromMetadata(resolver.asset);
      const uri = (asset.downloaded && asset.localUri) || asset.uri;
      if (uri.startsWith(androidResources)) {
        // An OTA export can use a different project path from the installed APK.
        // Preserve the actual name Expo Updates found in the APK's resources.
        const name = drawableResource.exec(uri)?.[1];
        return name ? resolver.fromSource(name) : resolver.resourceIdentifierWithoutScale();
      }
      return resolver.fromSource(uri);
    } catch {
      return resolver.defaultAsset();
    }
  });
}
