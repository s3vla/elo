import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// Abas com sublinhado laranja (Criar/Entrar, Dispositivo/Grupo)
export default function Tabs({ tabs, value, onChange }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.text, active && styles.textActive]}>{t.label}</Text>
            <View style={[styles.line, active && styles.lineActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: 24 },
  tab: { flex: 1, alignItems: 'center' },
  text: { color: colors.textMuted, fontSize: 15, paddingVertical: 10 },
  textActive: { color: colors.text, fontWeight: '700' },
  line: { height: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  lineActive: { height: 3, borderRadius: 2, backgroundColor: colors.primary },
});
