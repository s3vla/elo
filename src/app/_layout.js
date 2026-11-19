import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../components/Toast';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <StatusBar style="light" />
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
        </Stack>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
