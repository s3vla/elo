import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, themed } from '../theme';
import { haptic } from '../utils/field';

// Botão principal: laranja sólido com rótulo condensado em caixa alta
// (rótulo escuro no tema escuro, branco no modo sol: sempre ≥5:1).
// variant="ghost" = contorno, para ações secundárias.
export default function Button({
  title, onPress, loading = false, disabled = false, icon = null, iconRight = null,
  variant = 'primary', style,
}) {
  const inactive = disabled || loading;
  const ghost = variant === 'ghost';
  return (
    <Pressable
      onPress={(e) => { haptic.tap(); onPress?.(e); }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        ghost ? styles.ghost : styles.primary,
        disabled && !loading && styles.disabled,
        pressed && !inactive && { transform: [{ scale: 0.985 }], opacity: 0.92 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ghost ? colors.primary : colors.onPrimary} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text
            style={[
              styles.text,
              ghost && { color: colors.primary },
              disabled && { color: colors.textFaint },
            ]}
          >
            {title}
          </Text>
          {iconRight}
        </View>
      )}
    </Pressable>
  );
}

const styles = themed((colors) => ({
  base: {
    minHeight: 56, paddingHorizontal: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  primary: { backgroundColor: colors.primary },
  ghost: { borderWidth: 1, borderColor: colors.primary, backgroundColor: 'transparent' },
  disabled: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.lineStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { color: colors.onPrimary, fontFamily: fonts.display, fontSize: 19, letterSpacing: 1.2, textTransform: 'uppercase' },
}));
