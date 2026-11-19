import { StyleSheet, Text, View } from 'react-native';
import { initials } from '../utils/format';

const PALETTE = ['#3B6E8F', '#7A5C3E', '#4F6B4A', '#6D4F7A', '#8A4B4B', '#3E6A6A'];

export default function Avatar({ name, size = 40, status }) {
  const color = PALETTE[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
        <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initials(name)}</Text>
      </View>
      {status ? <View style={[styles.status, { backgroundColor: status }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#fff', fontWeight: '700' },
  status: {
    position: 'absolute', right: -1, bottom: -1, width: 12, height: 12,
    borderRadius: 6, borderWidth: 2, borderColor: '#1A2126',
  },
});
