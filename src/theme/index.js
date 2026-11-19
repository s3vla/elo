// Sistema visual do ELO — "instrumento de campo".
// Base do Figma (escuro + laranja + montanhas) com tipografia e detalhes
// inspirados em equipamentos de expedição (GPS, rádio, mapa topográfico).

export const colors = {
  bg: '#0B0F11',
  surface: '#141A1E',
  surfaceAlt: '#1B2329',
  surfaceGlass: 'rgba(20,26,30,0.86)',
  line: '#26313A',
  lineStrong: '#34414B',
  text: '#F2EEE6', // branco quente, como papel de caderno de campo
  textMuted: '#8F9AA1',
  textFaint: '#5D6870',
  primary: '#FF5A1F', // laranja do Figma
  primaryDeep: '#D9440F',
  primarySoft: 'rgba(255,90,31,0.14)',
  signal: '#5BD38A',
  signalSoft: 'rgba(91,211,138,0.14)',
  warning: '#F2B33D',
  danger: '#FF5F57',
  dangerSoft: 'rgba(255,95,87,0.12)',
  idle: '#6F7A82',
  // compatibilidade com nomes antigos
  border: '#26313A',
  success: '#5BD38A',
};

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'IBMPlexSans_400Regular',
  bodyMedium: 'IBMPlexSans_500Medium',
  bodySemi: 'IBMPlexSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
};

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const type = {
  // Títulos: condensado, caixa alta, como placa de trilha
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 52, color: colors.text, textTransform: 'uppercase' },
  h1: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, color: colors.text, textTransform: 'uppercase' },
  h2: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.text, textTransform: 'uppercase' },
  h3: { fontFamily: fonts.displaySemi, fontSize: 20, letterSpacing: 0.4, color: colors.text, textTransform: 'uppercase' },
  // Corpo
  title: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  // Dados: monoespaçado, como leitura de instrumento
  label: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 1.4, color: colors.textMuted, textTransform: 'uppercase' },
  data: { fontFamily: fonts.mono, fontSize: 12, letterSpacing: 0.3, color: colors.textMuted },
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
