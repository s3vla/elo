import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, themed } from '../theme';
import { haptic } from '../utils/field';

// Abas com sublinhado laranja (padrão do Figma), rótulos condensados.
// Aba ativa também muda de peso e de cor do texto, não só a linha.
export default function Tabs({ tabs, value, onChange }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((t, i) => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => { if (!active) haptic.tap(); onChange(t.key); }}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.text, active && styles.textActive]}>
              {t.label}
            </Text>
            <View style={[styles.line, active && styles.lineActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themed((colors) => ({
  row: { flexDirection: 'row', marginBottom: 26 },
  tab: { flex: 1 },
  text: {
    color: colors.textFaint, fontFamily: fonts.displaySemi, fontSize: 18, letterSpacing: 0.8,
    textTransform: 'uppercase', paddingVertical: 10,
  },
  textActive: { color: colors.text },
  line: { height: 1, backgroundColor: colors.lineStrong },
  lineActive: { height: 3, backgroundColor: colors.primary },
}));
