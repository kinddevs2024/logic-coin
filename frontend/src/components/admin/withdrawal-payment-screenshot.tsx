import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, View } from "react-native";
import { AppButton } from "@/components/buttons";
import { AppText } from "@/components/app-text";
import { useUiCopy } from "@/components/localized-native";

export async function pickPaymentScreenshot() {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.9, exif: false });
  if (result.canceled) return null;
  const image = result.assets[0]?.base64;
  if (!image || image.length > 6_990_508) throw new Error("Выберите скриншот размером до 5 МБ.");
  return image;
}

export function WithdrawalPaymentScreenshot({ load }: { load: () => Promise<{ image: string }> }) {
  const { copyText, copyContent } = useUiCopy();
  const [image, setImage] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (image) return <View style={{ gap: 8 }}>
    <Image accessibilityLabel={copyText("Скриншот перевода")} source={{ uri: image }} resizeMode="contain" style={{ width: "100%", height: 360 }} />
    <AppButton variant="ghost" compact onPress={() => setImage(undefined)}>{copyText("Скрыть скриншот")}</AppButton>
  </View>;
  return <View style={{ gap: 8 }}>
    <AppButton variant="secondary" compact disabled={loading} loading={loading} onPress={() => {
      setLoading(true);
      setError("");
      void load().then(result => setImage(result.image)).catch(() => setError("Не удалось загрузить скриншот.")).finally(() => setLoading(false));
    }}>{copyText("Посмотреть скриншот перевода")}</AppButton>
    {error ? <AppText accessibilityRole="alert">{copyContent(error)}</AppText> : null}
  </View>;
}
