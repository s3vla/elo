// Tela 1 — Boas-vindas
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import { colors, images } from '../theme';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Image source={images.bgWelcome} style={styles.bg} resizeMode="cover" />
      <LinearGradient colors={['transparent', colors.bg]} style={styles.fade} />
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
  bg: { position: 'absolute', top: 0, left: 0, right: 0, height: '58%', width: '100%' },
  fade: { position: 'absolute', left: 0, right: 0, top: '38%', height: '22%' },
  content: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24 },
  headline: { color: colors.text, fontSize: 38, lineHeight: 44, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 17, lineHeight: 26, marginTop: 18 },
});
