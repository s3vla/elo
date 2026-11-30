import { View } from 'react-native';
import { colors, themed } from '../theme';

// Atividade do grupo: cor + forma + texto, para não depender só da cor.
// Ativo = ponto cheio · Há pouco = anel · Silêncio = traço
export const STATUS_TEXT = { active: 'Ativo', recent: 'Há pouco', idle: 'Silêncio' };
export const STATUS_LABEL = { active: 'ativo agora', recent: 'ativo há pouco', idle: 'em silêncio' };
export const STATUS_HELP = {
  active: 'Mensagem nos últimos 10 minutos.',
  recent: 'Última mensagem entre 10 e 30 minutos atrás.',
  idle: 'Sem mensagens há mais de 30 minutos.',
};

export default function StatusMark({ status }) {
  if (status === 'active') return <View style={[styles.mark, { backgroundColor: colors.signal }]} />;
  if (status === 'recent') return <View style={[styles.mark, styles.ring]} />;
  return <View style={styles.dash} />;
}

const styles = themed((colors) => ({
  mark: { width: 12, height: 12, borderRadius: 6 },
  ring: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.warning },
  dash: { width: 12, height: 4, borderRadius: 2, marginVertical: 4, backgroundColor: colors.idle },
}));
