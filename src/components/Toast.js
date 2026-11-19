import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '../theme';
import { haptic } from '../utils/field';

// Aviso de resultado das operações, no formato de uma "transmissão" de rádio:
// TX OK (sucesso) · TX FALHOU (erro) · INFO.
const ToastContext = createContext({ show: () => {} });

const KIND = {
  success: { tag: 'TX OK', color: colors.signal },
  error: { tag: 'TX FALHOU', color: colors.danger },
  info: { tag: 'INFO', color: colors.textMuted },
};

export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const show = useCallback(
    (message, kind = 'success') => {
      clearTimeout(timer.current);
      if (kind === 'success') haptic.success();
      if (kind === 'error') haptic.error();
      setToast({ message, kind });
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
      timer.current = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
      }, 3000);
    },
    [anim],
  );

  const k = KIND[toast?.kind ?? 'info'];

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[
            styles.toast,
            { top: insets.top + 8 },
            { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] },
          ]}
        >
          <View style={[styles.bar, { backgroundColor: k.color }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.tag, { color: k.color }]}>{k.tag}</Text>
            <Text style={styles.text}>{toast.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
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
    borderColor: colors.lineStrong,
    backgroundColor: '#0F1417',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  bar: { width: 3, borderRadius: 2, marginLeft: 10 },
  tag: { fontFamily: fonts.monoMedium, fontSize: 10, letterSpacing: 1.6, marginBottom: 2 },
  text: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
});
