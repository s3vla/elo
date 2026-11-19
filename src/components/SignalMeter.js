import { View } from 'react-native';
import { colors } from '../theme';

// Medidor de sinal em barras (como em rádios portáteis)
export default function SignalMeter({ level = 0, bars = 4, height = 18, color }) {
  const tone = color ?? (level >= 3 ? colors.signal : level === 2 ? colors.warning : colors.danger);
  const active = Math.round((level / 3) * bars);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height }}>
      {Array.from({ length: bars }, (_, i) => (
        <View
          key={i}
          style={{
            width: 4,
            height: height * (0.35 + (0.65 * (i + 1)) / bars),
            borderRadius: 1,
            backgroundColor: i < active ? tone : colors.lineStrong,
          }}
        />
      ))}
    </View>
  );
}
