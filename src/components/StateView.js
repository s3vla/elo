import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

// Estados de uma consulta à API: carregando, erro (com "Tentar novamente") e vazio.
export function LoadingView({ text = 'Carregando...' }) {
  return (
    <View style={styles.box}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.muted}>{text}</Text>
    </View>
  );
}

export function ErrorView({ error, onRetry }) {
  const offline = error?.isConnectionError;
  return (
    <View style={styles.box}>
      <Ionicons name={offline ? 'cloud-offline-outline' : 'warning-outline'} size={40} color={colors.danger} />
      <Text style={styles.title}>{offline ? 'Falha de comunicação' : 'Algo deu errado'}</Text>
      <Text style={styles.muted}>{error?.message ?? 'Erro desconhecido.'}</Text>
      {onRetry ? (
        <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
          <Ionicons name="refresh" size={16} color={colors.primary} />
          <Text style={styles.retryText}>Tentar novamente</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyView({ icon = 'albums-outline', text }) {
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={36} color={colors.textFaint} />
      <Text style={styles.muted}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', paddingVertical: 36, gap: 10 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 14, textAlign: 'center', paddingHorizontal: 24 },
  retry: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: { color: colors.primary, fontWeight: '700' },
});
