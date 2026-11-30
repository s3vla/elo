import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, themed } from '../theme';
import { useThemeName } from '../theme/useTheme';
import { haptic } from '../utils/field';

// Aviso de resultado das operações. Cada tipo tem etiqueta e ícone próprios,
// então dá para distinguir sem depender da cor:
//   success OK · tx TX OK (algo foi transmitido pelo rádio)
//   check VERIFIQUE (falta algo da pessoa) · error ERRO (a operação falhou)
//   txfail TX FALHOU (a transmissão pelo rádio falhou) · info INFO
const ToastContext = createContext({ show: () => {} });

const kinds = () => ({
  success: { tag: 'OK', color: colors.signal, icon: 'checkmark-circle' },
  tx: { tag: 'Enviado pelo rádio', color: colors.signal, icon: 'radio' },
  check: { tag: 'VERIFIQUE', color: colors.danger, icon: 'alert-circle' },
  error: { tag: 'ERRO', color: colors.danger, icon: 'close-circle' },
  txfail: { tag: 'Não enviou', color: colors.danger, icon: 'close-circle' },
  info: { tag: 'INFO', color: colors.textMuted, icon: 'information-circle' },
});

export function ToastProvider({ children }) {
  useThemeName();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const show = useCallback(
    // opts.action = { label, onPress } mostra um botão (ex.: Desfazer); opts.duration em ms
    (message, kind = 'success', opts = {}) => {
      clearTimeout(timer.current);
      if (kind === 'success' || kind === 'tx') haptic.success();
      if (kind === 'error' || kind === 'txfail' || kind === 'check') haptic.error();
      setToast({ message, kind, action: opts.action ?? null });
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
      timer.current = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
      }, opts.duration ?? (opts.action ? 5000 : 3000));
    },
    [anim],
  );

  const k = kinds()[toast?.kind ?? 'info'];
  const hide = () => {
    clearTimeout(timer.current);
    Animated.timing(anim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setToast(null));
  };

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents={toast.action ? 'box-none' : 'none'}
          accessibilityLiveRegion="polite"
          style={[
            styles.toast,
            { top: insets.top + 8 },
            { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] },
          ]}
        >
          <Ionicons name={k.icon} size={22} color={k.color} style={styles.icon} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.tag, { color: k.color }]}>{k.tag}</Text>
            <Text style={styles.text}>{toast.message}</Text>
          </View>
          {toast.action ? (
            <Pressable
              onPress={() => { toast.action.onPress(); hide(); }}
              style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={styles.actionText}>{toast.action.label}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = themed((colors) => ({
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    paddingRight: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.control,
    backgroundColor: colors.surfaceSunk,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: colors.shadow,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  icon: { marginLeft: 14, marginTop: 1 },
  action: {
    alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 14,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.control,
  },
  actionText: { fontFamily: fonts.monoMedium, fontSize: 13, letterSpacing: 1, color: colors.text, textTransform: 'uppercase' },
  tag: { fontFamily: fonts.monoMedium, fontSize: 12, letterSpacing: 1.6, marginBottom: 2 },
  text: { color: colors.text, fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
}));
