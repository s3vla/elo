// Tokens visuais extraídos do Figma do ELO.
export const colors = {
  bg: '#0E1316',
  surface: '#1A2126',
  surfaceAlt: '#232B31',
  border: '#2E383F',
  text: '#FFFFFF',
  textMuted: '#9AA5AD',
  textFaint: '#6B767E',
  primary: '#FF5A1F',
  primaryDark: '#E9440E',
  success: '#34C759',
  warning: '#F5A524',
  danger: '#FF5A5F',
  idle: '#8E99A1',
  overlay: 'rgba(14,19,22,0.72)',
};

export const radius = { sm: 10, md: 14, lg: 18, pill: 999 };

export const space = (n) => n * 4;

export const font = {
  h1: { fontSize: 32, fontWeight: '800', color: colors.text },
  h2: { fontSize: 26, fontWeight: '800', color: colors.text },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  label: { fontSize: 13, color: colors.textMuted },
};

export const images = {
  bgWelcome: require('../../assets/img/bg_welcome.jpg'),
  bgGroups: require('../../assets/img/bg_groups.jpg'),
  photo_sunset: require('../../assets/img/photo_sunset.jpg'),
  thumb1: require('../../assets/img/thumb1.jpg'),
  thumb2: require('../../assets/img/thumb2.jpg'),
  thumb3: require('../../assets/img/thumb3.jpg'),
  thumb4: require('../../assets/img/thumb4.jpg'),
};

// Fotos de perfil do Figma (por nome do membro)
export const avatars = {
  Carlos: require('../../assets/img/av_carlos.jpg'),
  Mariana: require('../../assets/img/av_mariana.jpg'),
  Giandro: require('../../assets/img/av_giandro.jpg'),
  Rafa: require('../../assets/img/av_giandro.jpg'),
};
