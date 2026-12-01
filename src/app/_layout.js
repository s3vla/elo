import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { ToastProvider } from '../components/Toast';
import ConfirmHost from '../components/ConfirmHost';
import { deviceApi } from '../api/deviceApi';
import { colors } from '../theme';
import { applyTheme, restoreLocalTheme, useThemeName } from '../theme/useTheme';

restoreLocalTheme();

export default function RootLayout() {
  const theme = useThemeName(); // redesenha tudo ao trocar o tema

  // Web: idioma da página e anel de foco do teclado na cor do tema
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.documentElement.lang = 'pt-BR';
    let tag = document.getElementById('elo-focus');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'elo-focus';
      document.head.appendChild(tag);
    }
    tag.textContent = `
      :root :focus-visible:not([data-noring]) { outline: 2px solid ${colors.focus}; outline-offset: 2px; }
      ::selection { background: ${colors.primarySoft}; color: ${colors.text}; }
    `;
  }, [theme]);
  // Tema salvo no perfil (PATCH /profiles/:id em Configurações)
  useEffect(() => {
    deviceApi.profile().then((p) => { if (p?.theme) applyTheme(p.theme); }).catch(() => {});
  }, []);
  const [loaded, error] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  // Enquanto as fontes carregam, mostra só o fundo (evita "piscar" a fonte padrão)
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <StatusBar style={colors.scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="grupos" options={{ animation: 'fade' }} />
          <Stack.Screen name="novo-grupo" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="configuracoes" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="membros/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="ajuda" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
        <ConfirmHost />
      </ToastProvider>
    </SafeAreaProvider>
  );
}
