// Sistema visual do ELO — "instrumento de campo".
// Base do Figma (escuro + laranja + montanhas) com tipografia e detalhes
// inspirados em equipamentos de expedição (GPS, rádio, mapa topográfico).
//
// Dois temas com os mesmos papéis de cor:
//   escuro — padrão, para noite, barraca e tela com pouco brilho
//   sol    — claro e de alto contraste, para ler sob sol direto na trilha
//
// Regras dos papéis (pensadas para quem confunde tons parecidos):
//   primary  = só ação e marca (botões, links, seleção). Nunca erro, nunca foco.
//   danger   = só erro e ação destrutiva. Rosado, bem separado do laranja em
//              matiz E luminosidade, e sempre acompanhado de ícone ou texto.
//   focus    = contorno claro no escuro / escuro no sol (nada de laranja).
//   signal / warning / idle = estado; sempre com forma ou texto junto.
//   warning (atenção) é lavanda/anil: amarelo e oliva viram "laranja" para
//   quem tem deuteranopia ou protanopia, lavanda não (ΔE ≥ 90 contra primary).
// Todo texto passa de 4,5:1 sobre bg, surface e surfaceAlt nos dois temas.
import { StyleSheet } from 'react-native';

const palettes = {
  dark: {
    scheme: 'dark',
    bg: '#0B0F11',
    surface: '#141A1E',
    surfaceAlt: '#1B2329',
    surfaceSunk: '#0E1316', // compositor, toast, fundo do mini mapa
    surfaceGlass: 'rgba(20,26,30,0.86)',
    line: '#26313A', // divisórias
    lineStrong: '#34414B',
    control: '#5E6C78', // borda de campos e botões redondos (≥3:1)
    text: '#F2EEE6', // branco quente, como papel de caderno de campo
    textMuted: '#A3ADB3',
    textFaint: '#869199',
    primary: '#FF5A1F', // laranja do Figma
    primaryDeep: '#D9440F',
    primarySoft: 'rgba(255,90,31,0.14)',
    primaryLine: 'rgba(255,90,31,0.5)',
    onPrimary: '#0B0F11', // texto escuro sobre o laranja: 6,2:1
    focus: '#F2EEE6',
    signal: '#5BD38A',
    signalSoft: 'rgba(91,211,138,0.14)',
    signalLine: 'rgba(91,211,138,0.4)',
    warning: '#C9B8FF',
    danger: '#FF8FB0',
    onDanger: '#0B0F11', // texto sobre o rosa: 9:1
    dangerSoft: 'rgba(255,143,176,0.10)',
    idle: '#7C878F',
    topo: '#7C8E99',
    scrimRGB: '11,15,17', // véu sobre as fotos, na cor do fundo
    veilTop: 0.55, // opacidade do véu no topo das fotos (texto por cima)
    veilMid: 0.05,
    veilLow: 0.75,
    shadow: '#000',
  },
  sol: {
    scheme: 'light',
    bg: '#F3EFE6', // papel de mapa
    surface: '#FFFFFF',
    surfaceAlt: '#E7E1D5',
    surfaceSunk: '#ECE7DC',
    surfaceGlass: 'rgba(255,255,255,0.92)',
    line: '#D3CBBB',
    lineStrong: '#B4AB99',
    control: '#8A8172',
    text: '#0E1215',
    textMuted: '#353E45',
    textFaint: '#525B63',
    primary: '#C23B08', // laranja escurecido: 5,3:1 com branco
    primaryDeep: '#9E2F05',
    primarySoft: 'rgba(194,59,8,0.10)',
    primaryLine: 'rgba(194,59,8,0.55)',
    onPrimary: '#FFFFFF',
    focus: '#0E1215',
    signal: '#12703D',
    signalSoft: 'rgba(18,112,61,0.10)',
    signalLine: 'rgba(18,112,61,0.45)',
    warning: '#3D5A99',
    danger: '#6E0A3D', // vinho: 2:1 de luminosidade contra o laranja #C23B08
    onDanger: '#FFFFFF', // texto sobre o vinho: 12:1
    dangerSoft: 'rgba(110,10,61,0.07)',
    idle: '#5F676D',
    topo: '#6B7880',
    scrimRGB: '243,239,230',
    veilTop: 0.86, // no sol o texto é escuro: o véu claro precisa ser mais denso
    veilMid: 0.5,
    veilLow: 0.94,
    shadow: '#5B5140',
  },
};

export const THEMES = Object.keys(palettes);

let current = 'dark';
// Objeto único e mutável: quem importa `colors` sempre lê o tema atual.
export const colors = { ...palettes.dark };
const listeners = new Set();

export function getThemeName() {
  return current;
}

export function setThemeName(name) {
  if (!palettes[name] || name === current) return;
  current = name;
  Object.assign(colors, palettes[name]);
  listeners.forEach((fn) => fn(name));
}

export function subscribeTheme(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Véu na cor do fundo com transparência (sobre fotos)
export const scrim = (alpha) => `rgba(${colors.scrimRGB},${alpha})`;

// Estilos que dependem do tema: a função roda uma vez por tema e o resultado
// fica guardado. `styles.x` sempre devolve a versão do tema atual.
export function themed(factory, { sheet = true } = {}) {
  const cache = {};
  const resolve = () => {
    if (!cache[current]) {
      const built = factory(colors);
      cache[current] = sheet ? StyleSheet.create(built) : built;
    }
    return cache[current];
  };
  return new Proxy({}, {
    get: (_, key) => resolve()[key],
    has: (_, key) => key in resolve(),
    ownKeys: () => Reflect.ownKeys(resolve()),
    getOwnPropertyDescriptor: (_, key) => ({ ...Object.getOwnPropertyDescriptor(resolve(), key), configurable: true }),
  });
}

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

export const type = themed((c) => ({
  // Títulos: condensado, caixa alta, como placa de trilha
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 52, color: c.text, textTransform: 'uppercase' },
  h1: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, color: c.text, textTransform: 'uppercase' },
  h2: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: c.text, textTransform: 'uppercase' },
  h3: { fontFamily: fonts.displaySemi, fontSize: 20, letterSpacing: 0.4, color: c.text, textTransform: 'uppercase' },
  // Corpo (sans): frases que a pessoa lê
  title: { fontFamily: fonts.bodySemi, fontSize: 16, color: c.text },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: c.text },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: c.textMuted }, // dicas e ajuda
  error: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 19, color: c.danger }, // erro de campo (sempre com ícone)
  // Instrumento (mono): só leituras, rótulos curtos e metadados. Piso de 12 px.
  // Rótulo de seção/campo: sans, sem caixa alta (o mono fica reservado para leituras e dados)
  label: { fontFamily: fonts.bodySemi, fontSize: 13, letterSpacing: 0.2, color: c.textMuted },
  data: { fontFamily: fonts.mono, fontSize: 13, letterSpacing: 0.2, color: c.textMuted },
  meta: { fontFamily: fonts.mono, fontSize: 13, letterSpacing: 0.2, color: c.textMuted }, // horários, contagens
}), { sheet: false });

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
