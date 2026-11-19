import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius } from '../theme';

export default function Button({ title, onPress, loading = false, disabled = false, icon = null, iconRight = null, style }) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [styles.wrap, pressed && !inactive && { opacity: 0.85 }, style]}
    >
      {disabled && !loading ? (
        <View style={[styles.inner, styles.disabled]}>
          <Text style={[styles.text, { color: colors.textMuted, fontWeight: '500' }]}>{title}</Text>
        </View>
      ) : (
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.inner}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <View style={styles.row}>
              {icon}
              <Text style={styles.text}>{title}</Text>
              {iconRight}
            </View>
          )}
        </LinearGradient>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: 'hidden' },
  inner: { height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  disabled: { backgroundColor: '#3A444B' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
