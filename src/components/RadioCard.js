import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

// Cartão que mostra o rádio conectado (ou o aviso para conectar).
export default function RadioCard({ radio, loading, onPress, variant = 'compact' }) {
  if (loading) {
    return (
      <View style={[styles.card, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!radio) {
    return (
      <Pressable style={[styles.card, styles.warn]} onPress={onPress} accessibilityRole="button">
        <View style={styles.warnIcon}>
          <MaterialCommunityIcons name="access-point-off" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Conecte seu rádio para continuar</Text>
          <Text style={styles.link}>Abrir conexão do rádio</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable style={styles.card} onPress={onPress} accessibilityRole="button">
      {variant === 'hero' ? (
        <View style={styles.heroIcon}>
          <MaterialCommunityIcons name="access-point" size={24} color={colors.success} />
        </View>
      ) : (
        <View style={styles.dot} />
      )}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.title}>{variant === 'hero' ? 'Rádio conectado' : radio.name}</Text>
          {variant === 'hero' ? <View style={[styles.dot, { marginRight: 0, width: 8, height: 8 }]} /> : null}
        </View>
        <Text style={styles.sub}>
          {variant === 'hero' ? `${radio.name} · Sinal ${radio.signal}` : 'Bluetooth conectado'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 66,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(26,33,38,0.92)',
    marginBottom: 20,
  },
  center: { justifyContent: 'center' },
  warn: { borderColor: '#5A3A28', backgroundColor: '#1E1A17' },
  warnIcon: {
    width: 36, height: 36, borderRadius: 18, marginRight: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,90,31,0.15)',
  },
  heroIcon: {
    width: 46, height: 46, borderRadius: 23, marginRight: 14,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(52,199,89,0.15)',
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, marginRight: 14 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  link: { color: colors.primary, fontSize: 12, marginTop: 3 },
});
