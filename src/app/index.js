// Tela 1 — Boas-vindas
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import { LOGO_SVG } from '../assets/logo';
import { colors, images } from '../theme';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Image source={images.bgWelcome} style={styles.bg} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(14,19,22,0)', 'rgba(14,19,22,0.55)', colors.bg]}
        locations={[0.35, 0.6, 0.85]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.logo, { top: insets.top + 60 }]}>
        <SvgXml xml={LOGO_SVG} width={129} height={158} />
      </View>
      <View style={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.headline}>Conecte{'\n'}seu grupo{'\n'}em qualquer{'\n'}lugar.</Text>
        <Text style={styles.sub}>
          Localização em tempo real, mensagens e mais segurança para suas trilhas e expedições.
        </Text>
        <Button
          title="Começar"
          onPress={() => router.replace('/grupos')}
          iconRight={<Ionicons name="arrow-forward" size={22} color="#fff" />}
          style={{ marginTop: 40 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  logo: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  content: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24 },
  headline: { color: colors.text, fontSize: 38, lineHeight: 44, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 17, lineHeight: 26, marginTop: 18 },
});
