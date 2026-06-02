import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "./constants";

export function ScreenContainer({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View pointerEvents="none" style={styles.topWave} />
      <View pointerEvents="none" style={styles.bottomWave} />
      <View pointerEvents="none" style={styles.leafCluster}>
        <View style={[styles.leaf, styles.leafOne]} />
        <View style={[styles.leaf, styles.leafTwo]} />
        <View style={[styles.leaf, styles.leafThree]} />
      </View>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.titleBlock}>
      <View style={styles.titleLeafRow}>
        <View style={styles.titleLeaf} />
        <View style={styles.titleStem} />
      </View>
      <Text style={styles.title}>{children}</Text>
    </View>
  );
}

export function AppCard({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "privacy" | "sealed" | "released" }) {
  return (
    <View style={[styles.card, tone === "privacy" ? styles.privacyCard : null, tone === "sealed" ? styles.sealedCard : null, tone === "released" ? styles.releasedCard : null]}>
      <View pointerEvents="none" style={styles.cardSoftMark}>
        <View style={styles.cardLeaf} />
      </View>
      {children}
    </View>
  );
}

export function AppButton({
  label,
  onPress,
  variant = "primary",
  disabled
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" ? styles.secondaryButton : styles.primaryButton,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null
      ]}
    >
      <View pointerEvents="none" style={[styles.buttonLeaf, variant === "secondary" ? styles.buttonLeafSecondary : null]} />
      <Text style={[styles.buttonText, variant === "secondary" ? styles.secondaryButtonText : styles.primaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

export function AppTextInput(props: TextInputProps) {
  return <TextInput placeholderTextColor="#B69F91" {...props} style={[styles.input, props.multiline ? styles.textArea : null, props.style]} />;
}

export function EmotionChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function MeterSelector({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <View style={styles.meterWrap}>
      <Text style={styles.meterValue}>{value}</Text>
      <View style={styles.meterGrid}>
        {Array.from({ length: 11 }, (_, score) => (
          <Pressable key={score} onPress={() => onChange(score)} style={[styles.meterButton, value === score && styles.meterButtonSelected]}>
            <Text style={[styles.meterButtonText, value === score && styles.meterButtonTextSelected]}>{score}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function BodyText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function CaptionText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.caption}>{children}</Text>;
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background, overflow: "hidden" },
  topWave: {
    backgroundColor: COLORS.softPeach,
    borderBottomLeftRadius: 120,
    height: 190,
    opacity: 0.62,
    position: "absolute",
    right: -54,
    top: -82,
    transform: [{ rotate: "-8deg" }],
    width: 260
  },
  bottomWave: {
    backgroundColor: COLORS.softCream,
    borderTopRightRadius: 120,
    bottom: -96,
    height: 210,
    left: -70,
    opacity: 0.5,
    position: "absolute",
    transform: [{ rotate: "7deg" }],
    width: 280
  },
  leafCluster: {
    height: 70,
    opacity: 0.44,
    position: "absolute",
    right: 18,
    top: 84,
    width: 58
  },
  leaf: {
    backgroundColor: COLORS.peachAccent,
    borderBottomLeftRadius: 18,
    borderTopRightRadius: 18,
    height: 28,
    position: "absolute",
    width: 15
  },
  leafOne: { right: 24, top: 0, transform: [{ rotate: "34deg" }] },
  leafTwo: { right: 8, top: 24, transform: [{ rotate: "-20deg" }] },
  leafThree: { right: 30, top: 38, transform: [{ rotate: "15deg" }] },
  screen: { padding: 22, gap: 18, paddingBottom: 44 },
  titleBlock: { gap: 8 },
  titleLeafRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  titleLeaf: {
    backgroundColor: COLORS.peachAccent,
    borderBottomLeftRadius: 12,
    borderTopRightRadius: 12,
    height: 18,
    transform: [{ rotate: "-24deg" }],
    width: 11
  },
  titleStem: { backgroundColor: COLORS.milkBeige, borderRadius: 999, height: 3, width: 42 },
  title: { color: COLORS.textPrimary, fontSize: 26, lineHeight: 38, fontWeight: "500" },
  body: { color: COLORS.subText, fontSize: 16, lineHeight: 25 },
  caption: { color: COLORS.subText, fontSize: 13, lineHeight: 20 },
  card: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.line,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    gap: 10,
    shadowColor: COLORS.mainBrown,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    overflow: "hidden"
  },
  cardSoftMark: { opacity: 0.26, position: "absolute", right: 12, top: 12 },
  cardLeaf: {
    backgroundColor: COLORS.peachAccent,
    borderBottomLeftRadius: 18,
    borderTopRightRadius: 18,
    height: 30,
    transform: [{ rotate: "18deg" }],
    width: 18
  },
  privacyCard: { backgroundColor: COLORS.card, borderColor: COLORS.peachAccent },
  sealedCard: { backgroundColor: COLORS.softCream, borderColor: COLORS.milkBeige },
  releasedCard: { backgroundColor: COLORS.softPeach, borderColor: COLORS.peachAccent },
  button: { minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, overflow: "hidden" },
  buttonLeaf: {
    backgroundColor: "rgba(255, 255, 255, 0.28)",
    borderBottomLeftRadius: 26,
    borderTopRightRadius: 26,
    height: 42,
    left: 18,
    position: "absolute",
    transform: [{ rotate: "-22deg" }],
    width: 24
  },
  buttonLeafSecondary: { backgroundColor: COLORS.softPeach, opacity: 0.55 },
  primaryButton: { backgroundColor: COLORS.primary },
  secondaryButton: { backgroundColor: COLORS.card, borderColor: COLORS.line, borderWidth: 1 },
  primaryButtonText: { color: COLORS.textPrimary },
  secondaryButtonText: { color: COLORS.textPrimary },
  buttonText: { fontSize: 16, fontWeight: "600" },
  pressed: { backgroundColor: COLORS.primaryPressed, opacity: 0.9 },
  disabled: { opacity: 0.45 },
  input: {
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    color: COLORS.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16
  },
  textArea: { minHeight: 150, textAlignVertical: "top" },
  chip: { borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.card, paddingHorizontal: 14, paddingVertical: 11 },
  chipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryPressed },
  chipText: { color: COLORS.textPrimary, fontWeight: "700" },
  chipTextSelected: { color: COLORS.textPrimary },
  meterWrap: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.line,
    borderRadius: 22,
    borderWidth: 1,
    gap: 12,
    padding: 18,
    shadowColor: COLORS.mainBrown,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 14
  },
  meterValue: { color: COLORS.textPrimary, fontSize: 54, fontWeight: "800", textAlign: "center" },
  meterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  meterButton: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center" },
  meterButtonSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryPressed },
  meterButtonText: { color: COLORS.textPrimary, fontWeight: "800" },
  meterButtonTextSelected: { color: COLORS.textPrimary }
});
