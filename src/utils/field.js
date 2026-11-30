// Utilidades "de campo": telemetria do rádio, distância/direção e vibração.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Leitura aproximada de sinal (RSSI) para cada nível informado pela API
const SIGNAL = {
  forte: { level: 3, dbm: -68 },
  médio: { level: 2, dbm: -91 },
  fraco: { level: 1, dbm: -112 },
};
// label = como a pessoa lê o sinal ("forte"); dBm fica para a tela de ajustes
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const signalInfo = (s) => {
  const label = SIGNAL[s] ? s : 'sem leitura';
  return { level: 0, dbm: null, ...SIGNAL[s], label, title: cap(label) };
};

export const RADIO_FREQ = '915 MHz';

// Distância (Haversine) em metros entre dois pontos
export function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Direção cardeal (N, NE, L, SE, S, SO, O, NO) de a para b
export function bearing(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat))
    - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(deg / 45) % 8];
}

export function formatDistance(m) {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

// "29.6941° S, 51.1234° W" -> { lat, lng }  (para mostrar mensagens de coordenada como cartão)
export function parseCoordinates(text) {
  const m = /(-?\d{1,2}\.\d+)°?\s*([NS])[,\s]+(-?\d{1,3}\.\d+)°?\s*([EWLO])/i.exec(text ?? '');
  if (!m) return null;
  const lat = Number(m[1]) * (m[2].toUpperCase() === 'S' ? -1 : 1);
  const lng = Number(m[3]) * (/[WO]/i.test(m[4]) ? -1 : 1);
  return { lat, lng };
}

export function toDMS(value, pos, neg) {
  const abs = Math.abs(value);
  const d = Math.floor(abs);
  const min = Math.floor((abs - d) * 60);
  const s = Math.round(((abs - d) * 60 - min) * 60);
  return `${d}°${String(min).padStart(2, '0')}′${String(s).padStart(2, '0')}″${value < 0 ? neg : pos}`;
}

// Dias até a data de saída (AAAA-MM-DD)
export function daysUntil(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}

// Vibração curta (só no celular)
export const haptic = {
  tap: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};
