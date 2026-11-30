import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import SignalMeter from './SignalMeter';
import { colors, fonts, radius, type, themed } from '../theme';
import { RADIO_FREQ, signalInfo } from '../utils/field';
import { useReducedMotion } from '../utils/motion';

// Ponto verde pulsando = rádio vivo
export function LiveDot({ color, size = 8 }) {
  color = color ?? colors.signal;
  const a = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { a.setValue(1); return undefined; } // sem pulso: só o ponto
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1800, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [a, reduced]);
  return (
    <View style={{ width: size * 2.4, height: size * 2.4, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute', width: size * 2.4, height: size * 2.4, borderRadius: size * 1.2, backgroundColor: color,
          opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

// Leitura do rádio conectado, como o visor de um instrumento.
export default function RadioCard({ radio, loading, onPress, variant = 'compact' }) {
  if (loading) {
    return (
      <View style={[styles.card, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!radio) {
    return (
      <Pressable style={[styles.card, styles.warn]} onPress={onPress} accessibilityRole="button">
        <MaterialCommunityIcons name="access-point-off" size={22} color={colors.primary} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Conecte seu rádio para continuar</Text>
          <Text style={[type.data, { color: colors.primary, marginTop: 3 }]}>Abrir conexão do rádio →</Text>
        </View>
      </Pressable>
    );
  }

  const sig = signalInfo(radio.signal);

  if (variant === 'hero') {
    return (
      <Pressable style={({ pressed }) => [styles.card, styles.hero, pressed && { opacity: 0.85 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Rádio ${radio.name} conectado, sinal ${sig.label}. Abrir ajustes do rádio`}>
        <View style={styles.heroTop}>
          <View style={styles.row}>
            <LiveDot />
            <Text style={[type.label, { color: colors.signal }]}>Conectado</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
        <View style={styles.heroBottom}>
          <Text style={styles.radioName}>{radio.name}</Text>
          <View style={styles.readouts}>
            <Readout label="Sinal" value={sig.title} />
            <Readout label="Canal" value={RADIO_FREQ} />
            <SignalMeter level={sig.level} height={22} />
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Rádio ${radio.name} pronto, sinal Bluetooth ${sig.label}. Abrir ajustes do rádio`}>
      <LiveDot />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={styles.title}>{radio.name}</Text>
        <Text style={[type.data, { marginTop: 2 }]}>Pronto · Bluetooth {sig.label}</Text>
      </View>
      <SignalMeter level={sig.level} height={16} />
    </Pressable>
  );
}

function Readout({ label, value }) {
  return (
    <View>
      <Text style={styles.readLabel}>{label}</Text>
      <Text style={styles.readValue}>{value}</Text>
    </View>
  );
}

const styles = themed((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceGlass,
    marginBottom: 20,
  },
  warn: { borderColor: colors.primaryLine, backgroundColor: colors.primarySoft, borderStyle: 'dashed' },
  hero: { flexDirection: 'column', alignItems: 'stretch', padding: 16, gap: 14 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -6 },
  radioName: { fontFamily: fonts.display, fontSize: 34, lineHeight: 34, color: colors.text, letterSpacing: 0.5 },
  readouts: { flexDirection: 'row', gap: 16, alignItems: 'flex-end' },
  readLabel: { ...type.label, color: colors.textFaint, marginBottom: 3 },
  readValue: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.text },
  title: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 15 },
}));
