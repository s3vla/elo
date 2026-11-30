import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, type, themed } from '../theme';

// Cabeçalho das telas modais: título condensado + fechar.
export default function SheetHeader({ eyebrow, title, onClose }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={[type.label, { marginBottom: 6 }]}>{eyebrow}</Text> : null}
        <Text style={type.h1} accessibilityRole="header">{title}</Text>
      </View>
      <Pressable
        onPress={onClose}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Fechar"
        style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="close" size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = themed((colors) => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 16, marginBottom: 24 },
  close: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.control,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
}));
