import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, type, themed } from '../theme';
import { haptic } from '../utils/field';
import { useReducedMotion } from '../utils/motion';

// Estados de uma consulta à API: carregando, erro (com "Tentar de novo") e vazio.
// Linguagem de rádio: "buscando sinal", "sem sinal com a base".

export function LoadingView({ text = 'Sincronizando...' }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { pulse.setValue(0.4); return undefined; } // anel parado, ainda visível
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);
  return (
    <View style={styles.box} accessibilityLabel={text} accessibilityRole="progressbar" accessibilityLiveRegion="polite">
      <View style={styles.radar}>
        <Animated.View
          style={[
            styles.ring,
            { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }) },
            { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.6] }) }] },
          ]}
        />
        <View style={styles.core} />
      </View>
      <Text style={type.label}>{text}</Text>
    </View>
  );
}

export function ErrorView({ error, onRetry }) {
  const offline = error?.isConnectionError;
  return (
    <View style={styles.box}>
      {offline || error?.status ? (
        <Text style={styles.code}>{offline ? 'Sem sinal' : `Erro ${error.status}`}</Text>
      ) : null}
      <Text style={styles.title} accessibilityRole="header">{offline ? 'Sem sinal com a base' : 'Algo saiu da trilha'}</Text>
      <Text style={styles.muted}>{error?.message ?? 'Erro desconhecido.'}</Text>
      {onRetry ? (
        <Pressable
          style={({ pressed }) => [styles.retry, pressed && { opacity: 0.7 }]}
          onPress={() => { haptic.tap(); onRetry(); }}
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>↻  Tentar de novo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyView({ title, text, action }) {
  return (
    <View style={styles.box}>
      <Text style={styles.code}>— — —</Text>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={styles.muted}>{text}</Text>
      {action ? (
        <Pressable
          style={({ pressed }) => [styles.retry, pressed && { opacity: 0.7 }]}
          onPress={() => { haptic.tap(); action.onPress(); }}
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themed((colors) => ({
  box: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 10 },
  radar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: colors.primary },
  core: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  code: { ...type.label, color: colors.textFaint },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.text, textTransform: 'uppercase', textAlign: 'center' },
  muted: { ...type.small, textAlign: 'center' },
  retry: {
    marginTop: 8, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill,
    paddingHorizontal: 20, minHeight: 44, justifyContent: 'center',
  },
  retryText: { color: colors.primary, fontFamily: fonts.monoMedium, fontSize: 13, letterSpacing: 0.6 },
}));
