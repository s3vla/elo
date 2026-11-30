import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// true quando a pessoa pediu "reduzir movimento" no sistema.
// Animações em loop (pulso do rádio, radar de carregamento) ficam paradas.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (alive) setReduced(!!v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => { alive = false; sub?.remove?.(); };
  }, []);
  return reduced;
}
