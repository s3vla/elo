import { Alert, Platform } from 'react-native';

// Diálogo de confirmação que funciona no celular (Alert) e no navegador (window.confirm).
export function confirm({ title, message, confirmText = 'Confirmar', destructive = false }) {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
