// Ajuda — como o ELO funciona, em linguagem de trilha.
// Aberta pelo "?" da lista de grupos e pela dica do SOS.
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import SheetHeader from '../components/SheetHeader';
import Topo from '../components/Topo';
import StatusMark, { STATUS_HELP, STATUS_TEXT } from '../components/StatusMark';
import { colors, fonts, radius, themed, type } from '../theme';
import { useThemeName } from '../theme/useTheme';

const TOPICS = [
  {
    section: 'Emergência',
    icon: 'warning-outline',
    title: 'SOS',
    text: 'No chat, segure o botão SOS por 1 segundo. O botão fica rosa e uma barra enche; ao completar, todo o grupo recebe "Preciso de ajuda" com a sua posição. Um toque rápido não envia nada. Se foi sem querer, toque em "Foi alarme falso" no aviso que aparece.',
    danger: true,
  },
  {
    section: 'Mensagens',
    icon: 'checkmark-done-outline',
    title: 'O que o ✓ quer dizer',
    text: '"Enviando": a mensagem está indo para o seu rádio. "Enviado à rede" (✓): o rádio transmitiu pelo LoRa. "Sem confirmação": o rádio não respondeu a tempo; a mensagem pode ter saído, então só reenvie se precisar. "Falhou": não saiu; toque para tentar de novo. O rádio não sabe quem leu.',
  },
  {
    section: 'Mensagens',
    icon: 'chatbubble-ellipses-outline',
    title: 'Mensagens',
    text: 'Embaixo do campo de texto, a barra mostra se a mensagem "Cabe", está "Quase cheia" ou quantas letras é preciso cortar. Acentos e emojis ocupam mais espaço. Fotos não são enviadas: o rádio só leva texto e posição.',
  },
  {
    section: 'Mensagens',
    icon: 'flash-outline',
    title: 'Mensagens prontas',
    text: 'OK, Parado, Chegando e a sua posição saem com um toque, pensado para quem está de luva. A mensagem aparece tracejada na conversa por 4 segundos, com "Cancelar".',
  },
  {
    section: 'Mensagens',
    icon: 'create-outline',
    title: 'Suas mensagens prontas',
    text: 'Em Ajustes (engrenagem na lista de grupos), troque as três frases pelas que o seu grupo mais usa ("Água aqui", "Esperem", "Vou na frente"). Elas aparecem no chat no lugar de OK, Parado e Chegando.',
  },
  {
    section: 'Grupo',
    icon: 'qr-code-outline',
    title: 'Convidar alguém',
    text: 'No chat, abra o menu "…" e toque em "Convite do grupo". Mostre o QR para quem está ao lado ou compartilhe o link. A outra pessoa cola o link em Novo grupo > Entrar. Não precisa de internet.',
  },
  {
    section: 'Grupo',
    icon: 'people-outline',
    title: 'Pessoas vistas',
    text: 'Um canal de rádio não tem lista de inscritos. O ELO mostra quem já mandou mensagem ou posição no grupo. A posição fica "antiga" depois de 3 minutos sem atualização.',
  },
  {
    section: 'Grupo',
    icon: 'trash-outline',
    title: 'Fixar ou remover um grupo',
    text: 'Toque no ⋮ ao lado do grupo (ali também dá para fixar no topo), segure o grupo na lista ou use o menu "…" do chat. Remover tira o grupo deste celular e do seu rádio; quem tem o convite continua no canal.',
  },
  {
    section: 'Rádio e tela',
    icon: 'radio-outline',
    title: 'Sem internet, pelo rádio',
    text: 'O ELO conversa com um rádio LoRa pelo Bluetooth. O rádio leva as mensagens até uns 10 km, sem torre de celular. Por isso cada mensagem precisa ser curta: cerca de 200 letras.',
  },
  {
    section: 'Rádio e tela',
    icon: 'sunny-outline',
    title: 'Modo sol',
    text: 'Sob sol forte, toque em "Sol" no topo da lista de grupos ou no menu "…" do chat. A tela fica clara e com contraste alto. Toque na lua para voltar ao escuro.',
  },
  {
    section: 'Rádio e tela',
    icon: 'keypad-outline',
    title: 'Atalhos no computador',
    text: 'Na lista de grupos: / abre a busca e N cria um grupo. No chat: Enter envia, Shift+Enter quebra a linha e Esc fecha os menus.',
  },
];

export default function HelpScreen() {
  useThemeName();
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));
  return (
    <View style={styles.root}>
      <Topo opacity={0.08} color={colors.topo} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <SheetHeader title="Como funciona" onClose={close} />

        {TOPICS.map((t, i) => (
          <View key={t.title}>
          {i === 0 || TOPICS[i - 1].section !== t.section ? (
            <Text style={styles.section} accessibilityRole="header">{t.section}</Text>
          ) : null}
          <View style={styles.topic}>
            <View style={[styles.icon, t.danger && styles.iconDanger]}>
              <Ionicons name={t.icon} size={20} color={t.danger ? colors.danger : colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={type.h3}>{t.title}</Text>
              <Text style={styles.text}>{t.text}</Text>
            </View>
          </View>
          </View>
        ))}

        <View style={styles.topic}>
          <View style={styles.icon}>
            <Ionicons name="pulse-outline" size={20} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Atividade dos grupos</Text>
            {['active', 'recent', 'idle'].map((s) => (
              <View key={s} style={styles.legend}>
                <View style={styles.legendMark}><StatusMark status={s} /></View>
                <Text style={styles.legendText}>
                  <Text style={{ fontFamily: fonts.bodySemi, color: colors.text }}>{STATUS_TEXT[s]}. </Text>
                  {STATUS_HELP[s]}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  section: { ...type.label, marginTop: 22, marginBottom: 2, color: colors.text, fontSize: 15 },
  topic: {
    flexDirection: 'row', gap: 14, paddingVertical: 18,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  icon: {
    width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  iconDanger: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  text: { ...type.body, color: colors.textMuted, marginTop: 6 },
  legend: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 10 },
  legendMark: { width: 16, height: 20, alignItems: 'center', justifyContent: 'center' },
  legendText: { ...type.body, flex: 1, color: colors.textMuted },
}));

