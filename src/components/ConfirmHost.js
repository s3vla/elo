import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { registerConfirmHost } from '../utils/confirm';
import { colors, fonts, radius, themed, type } from '../theme';

// Diálogo de confirmação do app na web (no celular o sistema mostra o Alert nativo).
// Esc ou toque fora = cancelar. Ação destrutiva em vinho/rosa com ícone, nunca só cor.
export default function ConfirmHost() {
  const [req, setReq] = useState(null);

  useEffect(() => registerConfirmHost(setReq), []);

  const close = (ok) => {
    req?.resolve(ok);
    setReq(null);
  };

  useEffect(() => {
    if (!req || Platform.OS !== 'web') return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!req) return null;
  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Pressable style={styles.scrim} onPress={() => close(false)} accessibilityLabel="Cancelar" />
      <View style={styles.card} accessibilityRole="alert">
        <View style={styles.head}>
          {req.destructive ? <Ionicons name="warning" size={20} color={colors.danger} /> : null}
          <Text style={[type.h3, { flex: 1 }]}>{req.title}</Text>
        </View>
        <Text style={styles.message}>{req.message}</Text>
        <View style={styles.actions}>
          <Pressable
            onPress={() => close(false)}
            style={({ pressed }) => [styles.btn, styles.cancel, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
          <Pressable
            onPress={() => close(true)}
            style={({ pressed }) => [styles.btn, req.destructive ? styles.danger : styles.primary, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            autoFocus
          >
            {req.destructive ? <Ionicons name="remove-circle-outline" size={16} color={colors.onDanger} /> : null}
            <Text style={[styles.okText, { color: req.destructive ? colors.onDanger : colors.onPrimary }]}>{req.confirmText}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = themed((colors) => ({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', padding: 24, zIndex: 100 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scheme === 'dark' ? 'rgba(0,0,0,0.6)' : 'rgba(30,24,16,0.4)' },
  card: {
    borderRadius: radius.lg, padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.control,
    shadowColor: colors.shadow, shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 12 },
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  message: { ...type.body, color: colors.textMuted, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btn: { flex: 1, minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  cancel: { borderWidth: 1, borderColor: colors.control },
  cancelText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  danger: { backgroundColor: colors.danger },
  primary: { backgroundColor: colors.primary },
  okText: { fontFamily: fonts.bodySemi, fontSize: 15 },
}));
