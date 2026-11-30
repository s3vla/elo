import { Alert, Platform } from 'react-native';

// Diálogo de confirmação.
// Celular: Alert nativo do sistema.
// Web: diálogo do próprio app (ConfirmHost, montado no _layout), com as cores do tema;
// se o host ainda não existir, cai no window.confirm do navegador.
let host = null;
export function registerConfirmHost(fn) {
  host = fn;
  return () => { if (host === fn) host = null; };
}

export function confirm({ title, message, confirmText = 'Confirmar', destructive = false }) {
  if (Platform.OS === 'web') {
    if (host) return new Promise((resolve) => host({ title, message, confirmText, destructive, resolve }));
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
