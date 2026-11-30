// Tela 1 — Boas-vindas
import { useEffect, useRef } from 'react';
import { Animated, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import Topo from '../components/Topo';
import { LOGO_SVG } from '../assets/logo';
import { colors, fonts, images, scrim, type, themed } from '../theme';
import { useThemeName } from '../theme/useTheme';


export default function WelcomeScreen() {
  useThemeName();
  const insets = useSafeAreaInsets();
  // Entrada animada no celular; na web o conteúdo já aparece pronto
  const rise = useRef(new Animated.Value(Platform.OS === 'web' ? 1 : 0)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') Animated.timing(rise, { toValue: 1, duration: 900, delay: 150, useNativeDriver: true }).start();
  }, [rise]);

  const enter = (from) => ({
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });

  return (
    <View style={styles.root}>
      <Image source={images.bgWelcome} style={styles.bg} resizeMode="cover" />
      <LinearGradient
        colors={[scrim(colors.veilTop), scrim(colors.veilMid), scrim(colors.veilLow), colors.bg]}
        locations={[0, 0.25, 0.55, 0.78]}
        style={StyleSheet.absoluteFill}
      />
      <Topo opacity={0.1} color={colors.topo} style={{ top: '45%' }} />

      {/* Faixa de coordenadas, como no visor de um GPS */}
      <View style={[styles.strip, { top: insets.top + 12 }]}>
        <Text style={type.data}>29°41′S  51°07′W</Text>
        <Text style={type.data}>ALT 1.240 m</Text>
      </View>

      <Animated.View style={[styles.logo, { top: insets.top + 70 }, enter(-12)]}>
        <SvgXml xml={LOGO_SVG.replace('fill="white"', `fill="${colors.text}"`)} width={112} height={137} />
      </Animated.View>

      <Animated.View style={[styles.content, { paddingBottom: insets.bottom + 20 }, enter(24)]}>
        <Text style={type.label}>Comunicação fora da área de cobertura</Text>
        <Text style={styles.headline}>
          Conecte seu grupo em qualquer lugar<Text style={{ color: colors.primary }}>.</Text>
        </Text>
        <Text style={styles.sub}>
          Mensagens e localização pelo rádio LoRa, sem internet e sem torre de celular.
          Feito para trilhas, travessias e expedições.
        </Text>

        <View style={styles.specs}>
          <Spec value="~10 km" label="alcance" />
          <View style={styles.specDivider} />
          <Spec value="0" label="torres" />
          <View style={styles.specDivider} />
          <Spec value="200 B" label="por msg" />
        </View>

        <Button
          title="Começar"
          onPress={() => router.replace('/grupos')}
          iconRight={<Ionicons name="arrow-forward" size={20} color={colors.onPrimary} />}
        />
      </Animated.View>
    </View>
  );
}

function Spec({ value, label }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.specValue}>{value}</Text>
      <Text style={type.label}>{label}</Text>
    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  bg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  strip: {
    position: 'absolute', left: 24, right: 24, flexDirection: 'row', justifyContent: 'space-between',
  },
  logo: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  content: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24 },
  headline: { ...type.hero, marginTop: 10 },
  sub: { ...type.body, color: colors.textMuted, marginTop: 14 },
  specs: {
    flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 24, paddingVertical: 14,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line,
  },
  specDivider: { width: 1, height: 28, backgroundColor: colors.line, marginHorizontal: 14 },
  specValue: { fontFamily: fonts.display, fontSize: 24, color: colors.text, marginBottom: 2 },
}));
