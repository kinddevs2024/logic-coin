import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { CopyTextInput as TextInput, useUiCopy } from "@/components/localized-native";
import { useAppTheme } from "@/hooks/use-app-theme";
import { detectCardBrand, formatCardNumber, formatExpiration, isValidCardNumber, isValidExpiration, type PaymentCardBrand } from "@/lib/payment-card";
import { accentForeground } from "@/lib/theme-colors";

import { paymentCardArt } from "./payment-card-art";

const invalidNumberCopy = {
  ru: "Укажите 16-значный номер карты UZCARD, HUMO, Visa, Mastercard или UnionPay.",
  uz: "UZCARD, HUMO, Visa, Mastercard yoki UnionPay kartasining 16 xonali raqamini kiriting.",
  en: "Enter a 16-digit UZCARD, HUMO, Visa, Mastercard or UnionPay card number.",
};
const brandNames = { visa: "Visa", mastercard: "Mastercard", uzcard: "UZCARD", humo: "HUMO", unionpay: "UnionPay", other: "Банковская карта" };

type KnownBrand = Exclude<PaymentCardBrand, "other">;
type CardFace = {
  colors: readonly [string, string, ...string[]];
  wordmark?: { xml: string; aspectRatio: number; top: number };
};

const cardFaces: Record<KnownBrand, CardFace> = {
  visa: {
    colors: ["#2143DD", "#092382"],
    wordmark: { xml: paymentCardArt.visa, aspectRatio: 670 / 222, top: 0.14 },
  },
  mastercard: { colors: ["#5A2339", "#271322"] },
  uzcard: {
    colors: ["#086E5B", "#05372F"],
    wordmark: { xml: paymentCardArt.uzcard, aspectRatio: 105 / 20, top: 0.23 },
  },
  humo: {
    colors: ["#204978", "#132644"],
    wordmark: { xml: paymentCardArt.humo, aspectRatio: 190 / 49, top: 0.2 },
  },
  unionpay: { colors: ["#612D50", "#17385C", "#075346"] },
};

type PaymentCardProps = {
  cardNumber: string;
  /** A private label, never the legal cardholder name or a payout field. */
  holderName: string;
  expiration: string;
  savedLast4?: string;
  savedBrand?: PaymentCardBrand;
  readOnly?: boolean;
  onCardNumberChange: (value: string) => void;
  onHolderNameChange: (value: string) => void;
  onExpirationChange: (value: string) => void;
};

export function PaymentCard({ cardNumber, holderName, expiration, savedLast4, savedBrand, readOnly = false, onCardNumberChange, onHolderNameChange, onExpirationChange }: PaymentCardProps) {
  const { copyText, language } = useUiCopy();
  const theme = useAppTheme();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const [numberTouched, setNumberTouched] = useState(false);
  const brand = readOnly && savedBrand ? savedBrand : detectCardBrand(cardNumber);
  const displayedNumber = readOnly && savedLast4 ? `•••• •••• •••• ${savedLast4}` : cardNumber;
  const face = brand === "other" ? undefined : cardFaces[brand];
  const background = face?.colors[0] ?? String(theme.mode === "dark" || theme.mode === "graphite" ? theme.surfaceRaised : theme.primary);
  const foreground = face ? "#FFFFFF" : accentForeground(background, "dark");
  const numberInvalid = !readOnly && numberTouched && Boolean(cardNumber) && (!isValidCardNumber(cardNumber) || brand === "other");
  const expirationInvalid = !readOnly && Boolean(expiration) && !isValidExpiration(expiration);
  const measuredWidth = cardWidth || 270;
  // Keep all four groups of digits on one line across viewport sizes.
  const numberWidth = measuredWidth - 42;
  const numberFontSize = Math.max(1, Math.min(21, Math.floor((numberWidth - 6) / (19 * 0.66))));
  const logoWidth = Math.max(56, Math.min(88, Math.floor(measuredWidth * 0.29)));
  const optionalInput = [styles.optionalInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }];

  return (
    <View style={styles.container}>
      <View testID="payment-card" onLayout={event => setCardWidth(event.nativeEvent.layout.width)} style={[styles.card, { backgroundColor: background, borderColor: focused ? theme.primary : theme.border, shadowColor: theme.shadow }, focused && styles.focused]}>
        {brand !== "other" ? <CardArtwork brand={brand} width={measuredWidth} /> : null}
        <View style={styles.cardTop}>
          <View style={styles.cardIdentity}>
            <AppText numberOfLines={1} adjustsFontSizeToFit style={[styles.wordmark, { color: foreground }]}>Logic Coin.</AppText>
            <MaterialCommunityIcons name="contactless-payment" size={21} color={foreground} />
          </View>
          <CardBrandMark brand={brand} foreground={foreground} width={logoWidth} />
        </View>
        <View style={styles.cardBottom}>
          <View style={styles.cardContent}>
            {holderName.trim() || expiration ? <View style={styles.metadata}>
              <AppText numberOfLines={1} style={[styles.privateLabel, { color: foreground }]}>{holderName.trim()}</AppText>
              {expiration ? <AppText style={[styles.expiration, { color: foreground }]}>{expiration}</AppText> : null}
            </View> : null}
            <TextInput
              accessibilityLabel={copyText("Номер банковской карты")}
              accessibilityHint={copyText("Введите 16 цифр")}
              aria-invalid={numberInvalid}
              editable={!readOnly}
              value={displayedNumber}
              onChangeText={value => onCardNumberChange(formatCardNumber(value))}
              onFocus={() => setFocused(true)}
              onBlur={() => { setFocused(false); setNumberTouched(true); }}
              keyboardType="number-pad"
              inputMode="numeric"
              autoComplete="cc-number"
              textContentType="creditCardNumber"
              multiline={false}
              allowFontScaling={false}
              maxLength={19}
              placeholder="0000 0000 0000 0000"
              placeholderTextColor={foreground === "#FFFFFF" ? "rgba(255,255,255,0.68)" : "rgba(8,23,45,0.65)"}
              selectionColor={foreground}
              style={[styles.cardNumber, { color: foreground, fontSize: numberFontSize }]}
            />
          </View>
        </View>
      </View>
      {numberInvalid ? <AppText variant="caption" color={String(theme.danger)} accessibilityLiveRegion="polite">{invalidNumberCopy[language]}</AppText> : null}
      {!readOnly ? <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen || expirationInvalid }} onPress={() => setDetailsOpen(value => !value)} style={({ pressed }) => [styles.detailsToggle, { borderColor: theme.border }, pressed && styles.pressed]}>
          <View style={styles.detailsTitle}><AppText variant="label">{copyText("Название и срок действия")}</AppText><AppText variant="caption" muted>{copyText("Необязательно")}</AppText></View>
          <Ionicons name={detailsOpen || expirationInvalid ? "chevron-up" : "chevron-down"} size={18} color={String(theme.textMuted)} />
        </Pressable>
        {detailsOpen || expirationInvalid ? <View style={styles.optionalFields}>
          <View style={styles.optionalField}>
            <AppText variant="caption" muted>{copyText("Название карты для себя")}</AppText>
            <TextInput accessibilityLabel={copyText("Название карты для себя")} value={holderName} onChangeText={onHolderNameChange} maxLength={40} autoComplete="off" placeholder={copyText("Например, моя основная карта")} placeholderTextColor={String(theme.textMuted)} style={optionalInput} />
          </View>
          <View style={styles.optionalField}>
            <AppText variant="caption" muted>{copyText("Срок действия · необязательно")}</AppText>
            <TextInput accessibilityLabel={copyText("Срок действия карты")} aria-invalid={expirationInvalid} value={expiration} onChangeText={value => onExpirationChange(formatExpiration(value))} keyboardType="number-pad" inputMode="numeric" autoComplete="cc-exp" maxLength={5} placeholder="MM/YY" placeholderTextColor={String(theme.textMuted)} style={optionalInput} />
            {expirationInvalid ? <AppText variant="caption" color={String(theme.danger)} accessibilityLiveRegion="polite">{copyText("Укажите действующий срок в формате MM/YY или оставьте поле пустым")}</AppText> : null}
          </View>
        </View> : null}
      </> : null}
    </View>
  );
}

const CardArtwork = memo(function CardArtwork({ brand, width }: { brand: KnownBrand; width: number }) {
  const { colors, wordmark } = cardFaces[brand];
  const markWidth = width * 0.89;

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.cardArtwork}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {wordmark ? (
        <View style={[styles.backgroundWordmark, { top: width * wordmark.top }]}>
          <SvgXml xml={wordmark.xml} width={markWidth} height={markWidth / wordmark.aspectRatio} />
        </View>
      ) : brand === "mastercard" ? (
        <View style={styles.mastercardCircles}>
          <View style={[styles.mastercardCircle, styles.mastercardRed]} />
          <View style={[styles.mastercardCircle, styles.mastercardGold]} />
        </View>
      ) : (
        <AppText allowFontScaling={false} numberOfLines={1} style={[styles.backgroundWordmark, styles.backgroundBrandText, { fontSize: width * 0.19, lineHeight: width * 0.23 }]}>
          UnionPay
        </AppText>
      )}
    </View>
  );
});

function CardBrandMark({ brand, foreground, width }: { brand: PaymentCardBrand; foreground: string; width: number }) {
  const { copyText } = useUiCopy();
  const logo = brand === "other" || brand === "unionpay" ? null : paymentCardArt[brand];

  return (
    <View accessible accessibilityLabel={copyText(brandNames[brand])} accessibilityRole="image" style={[styles.logoWrap, { width }]}>
      {logo ? (
        <SvgXml xml={logo} width={width} height={brand === "mastercard" ? 34 : 26} />
      ) : brand === "unionpay" ? (
        <AppText numberOfLines={1} style={styles.brandText}>UnionPay</AppText>
      ) : (
        <Ionicons name="card-outline" size={28} color={foreground} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, width: "100%", maxWidth: 420, alignSelf: "center" },
  captionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  info: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  card: { width: "100%", aspectRatio: 1.67, borderRadius: 18, padding: 20, borderWidth: 1, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4, justifyContent: "space-between" },
  focused: { borderWidth: 2, padding: 19 },
  cardArtwork: { ...StyleSheet.absoluteFill, borderRadius: 17, overflow: "hidden" },
  backgroundWordmark: { position: "absolute", right: "-5%", opacity: 0.25 },
  backgroundBrandText: { top: "29%", color: "#FFFFFF", fontWeight: "900", letterSpacing: -3 },
  mastercardCircles: { position: "absolute", right: "-5%", top: "14%", width: "64%", aspectRatio: 1.72 },
  mastercardCircle: { position: "absolute", top: 0, width: "57%", aspectRatio: 1, borderRadius: 999 },
  mastercardRed: { left: 0, backgroundColor: "rgba(243,56,80,0.36)" },
  mastercardGold: { right: 0, backgroundColor: "rgba(255,160,76,0.32)" },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cardIdentity: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  wordmark: { flexShrink: 1, fontSize: 19, lineHeight: 25, fontWeight: "700", letterSpacing: -0.6 },
  cardBottom: { flexDirection: "row", alignItems: "flex-end" },
  cardContent: { flex: 1, minWidth: 0, gap: 3 },
  metadata: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  privateLabel: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: "600" },
  expiration: { fontSize: 12, lineHeight: 17, fontWeight: "600", fontVariant: ["tabular-nums"] },
  cardNumber: { width: "100%", minWidth: 0, minHeight: 44, backgroundColor: "transparent", borderWidth: 0, fontSize: 19, fontWeight: "600", fontFamily: Platform.select({ ios: "Courier", default: "monospace" }), padding: 0, fontVariant: ["tabular-nums"], ...Platform.select({ web: { outlineWidth: 0, outlineStyle: "solid" as const }, default: {} }) },
  logoWrap: { minHeight: 34, alignItems: "flex-end", justifyContent: "center" },
  brandText: { color: "#FFFFFF", fontSize: 15, letterSpacing: -0.5, fontWeight: "800" },
  hint: { flex: 1, lineHeight: 18 },
  detailsToggle: { minHeight: 54, borderTopWidth: 1, marginTop: 8, paddingTop: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  detailsTitle: { flex: 1, gap: 2 },
  optionalFields: { gap: 12, paddingTop: 4 },
  optionalField: { gap: 6 },
  optionalInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 46, fontSize: 15 },
  pressed: { opacity: 0.72 },
});
