import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { getThemeName, setThemeName, subscribeTheme } from './index';

const STORAGE_KEY = 'elo.theme';

// Faz o componente redesenhar quando o tema muda. Devolve o nome do tema atual.
export function useThemeName() {
  return useSyncExternalStore(subscribeTheme, getThemeName, getThemeName);
}

// Na web, lembra a escolha no navegador para abrir já no tema certo.
// No celular a escolha vem do perfil (GET /profile) ao abrir o app.
export function restoreLocalTheme() {
  if (Platform.OS !== 'web') return;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setThemeName(saved);
  } catch {
    // armazenamento bloqueado: segue no tema padrão
  }
}

export function applyTheme(name) {
  setThemeName(name);
  if (Platform.OS !== 'web') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // sem armazenamento local: a escolha continua salva no perfil
  }
}
