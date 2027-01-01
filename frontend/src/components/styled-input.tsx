import { useUiCopy , CopyTextInput as TextInput } from "@/components/localized-native";
import React, { type ComponentProps } from "react";
import { StyleSheet, View, type TextInputProps } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import Ionicons from "@expo/vector-icons/Ionicons";

import { AppText } from "@/components/app-text";
import { useAppTheme } from "@/hooks/use-app-theme";

export interface StyledInputProps {
  label?: string;
  accessibilityLabel?: string;
  placeholder?: string;
  animatePlaceholder?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  icon?: ComponentProps<typeof Ionicons>["name"];
  error?: string;
  hint?: string;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoComplete?: TextInputProps["autoComplete"];
  autoFocus?: boolean;
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  keyboardType?: TextInputProps["keyboardType"];
  secureTextEntry?: boolean;
  disabled?: boolean;
  required?: boolean;
}

export function StyledInput({
  label,
  accessibilityLabel,
  placeholder,
  animatePlaceholder = false,
  value,
  onChangeText,
  icon,
  error,
  hint,
  autoCapitalize = "none",
  autoComplete,
  autoFocus = false,
  onSubmitEditing,
  keyboardType = "default",
  secureTextEntry = false,
  disabled = false,
  required = false,
}: StyledInputProps) {
  const { copyText, copyContent } = useUiCopy();
  const theme = useAppTheme();
  const [isFocused, setIsFocused] = React.useState(false);
  const [placeholderFrame, setPlaceholderFrame] = React.useState<string | null>(null);
  const hintFinished = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const placeholderText = copyText(placeholder);
  const stopHint = () => {
    if (!animatePlaceholder) return;
    hintFinished.current = true;
    setPlaceholderFrame(null);
  };

  React.useEffect(() => {
    if (!animatePlaceholder || !placeholderText || reduceMotion || disabled || value || hintFinished.current) return;

    const letters = Array.from(placeholderText);
    const typing = letters.map((_, index) => ({
      text: letters.slice(0, index + 1).join(""),
      hold: index === letters.length - 1 ? 300 : 65,
    }));
    const masking = letters.map((_, index) => ({
      text: "*".repeat(index + 1) + letters.slice(index + 1).join(""),
      hold: index === letters.length - 1 ? 420 : 48,
    }));
    const frames = [{ text: "", hold: 90 }, ...typing, ...masking, { text: "", hold: 190 }, ...typing, ...masking];
    let timer: ReturnType<typeof setTimeout>;
    const play = (index: number) => {
      if (hintFinished.current) return;
      const frame = frames[index];
      if (!frame) {
        hintFinished.current = true;
        setPlaceholderFrame(null);
        return;
      }
      setPlaceholderFrame(frame.text);
      timer = setTimeout(() => play(index + 1), frame.hold);
    };
    timer = setTimeout(() => play(0), 80);
    return () => clearTimeout(timer);
  }, [animatePlaceholder, disabled, placeholderText, reduceMotion, value]);

  return (
    <View style={styles.container}>
      {label && (
        <View style={styles.labelRow}>
          <AppText variant="label" style={styles.label}>
            {copyContent(label)}
          </AppText>
          {required && (
            <AppText style={{ color: String(theme.danger) }}>*</AppText>
          )}
        </View>
      )}
      <View
        style={[
          styles.inputWrapper,
          {
            borderColor: error
              ? String(theme.danger)
              : isFocused
                ? String(theme.primary)
                : String(theme.border),
            backgroundColor: disabled ? String(theme.surfaceMuted) : String(theme.surface),
          },
        ]}
      >
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={String(isFocused ? theme.primary : theme.textMuted)}
            style={styles.icon}
          />
        )}
        <TextInput
          accessibilityLabel={copyText(accessibilityLabel ?? label)}
          style={[
            styles.input,
            { color: String(theme.text) },
          ]}
          placeholder={value || reduceMotion ? placeholderText : placeholderFrame ?? placeholderText}
          placeholderTextColor={String(theme.textMuted)}
          value={value}
          onChangeText={(text) => {
            stopHint();
            onChangeText(text);
          }}
          onPressIn={stopHint}
          onFocus={() => {
            if (!autoFocus) stopHint();
            setIsFocused(true);
          }}
          onBlur={() => setIsFocused(false)}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={onSubmitEditing ? "go" : undefined}
          submitBehavior={onSubmitEditing ? "submit" : undefined}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          editable={!disabled}
        />
      </View>
      {error && (
        <AppText variant="caption" color={String(theme.danger)} style={styles.error}>
          {copyContent(error)}
        </AppText>
      )}
      {hint && !error && (
        <AppText variant="caption" muted style={styles.hint}>
          {copyContent(hint)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  labelRow: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 4,
  },
  label: {
    fontWeight: "600",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 10,
  },
  icon: {
    width: 20,
  },
  input: {
    flex: 1,
    fontSize: 16,
    height: "100%",
  },
  error: {
    paddingHorizontal: 4,
  },
  hint: {
    paddingHorizontal: 4,
  },
});
