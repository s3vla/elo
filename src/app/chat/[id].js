// Tela 4 — Chat do grupo
// GET /groups/:id e /messages, POST /messages, DELETE /groups/:id (menu).
// Mensagem que falha fica marcada e pode ser reenviada com um toque.
// Anexo (clipe): foto da galeria ou "minha posição" (vira cartão de coordenadas).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, FlatList, Image, KeyboardAvoidingView, Linking, Platform, Pressable, Share,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { inviteLink } from '../../utils/invite';
import { groupsApi } from '../../api/groupsApi';
import { messagesApi } from '../../api/messagesApi';
import { deviceApi } from '../../api/deviceApi';
import Avatar from '../../components/Avatar';
import Topo from '../../components/Topo';
import { LiveDot } from '../../components/RadioCard';
import SignalMeter from '../../components/SignalMeter';
import { ErrorView, LoadingView } from '../../components/StateView';
import { useToast } from '../../components/Toast';
import { TOPO_PATH } from '../../assets/topo';
import { byteLength, MAX_MESSAGE_BYTES, validateMessage } from '../../validation/messageValidator';
import { hourMinute } from '../../utils/format';
import { haptic, signalInfo, toDMS } from '../../utils/field';
import { confirm } from '../../utils/confirm';
import { colors, fonts, images, radius, type, themed } from '../../theme';
import { applyTheme, useThemeName } from '../../theme/useTheme';

const SEGMENTS = 20; // medidor de pacote: 20 segmentos de 10 bytes

// Mensagens de um toque: curtas (cabem folgado no pacote) e fáceis com luva
const DEFAULT_QUICK = ['OK, entendido.', 'Parado aqui.', 'Chegando.'];
const QUICK_ICONS = ['checkmark', 'hand-left-outline', 'walk'];
const QUICK_SHORT = { 'OK, entendido.': 'OK', 'Parado aqui.': 'Parado', 'Chegando.': 'Chegando' };
const SOS_TEXT = 'SOS · Preciso de ajuda!';
const SOS_HOLD_MS = 1000;

// Junta a lista do servidor com as mensagens locais (pendentes, enviando, falhas).
// Uma local "enviando" que já aparece no servidor some, para não duplicar.
function mergeLive(prev, server) {
  const states = new Map(prev.filter((m) => typeof m.id !== 'string').map((m) => [m.id, m.state]));
  const fromServer = server.map((m) => ({ ...m, state: states.get(m.id) ?? 'sent' }));
  const local = prev.filter((m) => typeof m.id === 'string').filter((l) => !(
    l.state === 'sending' && server.some((s) => s.mine && s.text === l.text && (s.type ?? null) === (l.type ?? null)
      && Math.abs(new Date(s.createdAt) - new Date(l.createdAt)) < 15000)
  ));
  return [...fromServer, ...local];
}

export default function ChatScreen() {
  const theme = useThemeName();
  const { id, convite } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const listRef = useRef(null);

  const [group, setGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [radio, setRadio] = useState(null);
  const [me, setMe] = useState('Eu');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(convite === '1');
  const [quickTexts, setQuickTexts] = useState(DEFAULT_QUICK);
  const quickList = quickTexts.map((t, i) => ({ text: t, label: QUICK_SHORT[t] ?? t, icon: QUICK_ICONS[i] ?? 'chatbubble-outline' }));

  // Web: Esc fecha o menu "…" e o menu do clipe
  useEffect(() => {
    if (Platform.OS !== 'web' || (!menuOpen && !inviteOpen)) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); setInviteOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, inviteOpen]);
  const [composerH, setComposerH] = useState(140);
  const near = { bottom: composerH + 8 }; // avisos do chat perto do polegar, acima do compositor
  // Na tela do chat todo aviso aparece embaixo: no topo cobriria o SOS e o menu
  const say = (msg, kind, opts = {}) => toast.show(msg, kind, { ...near, ...opts });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [g, msgs, r, profile] = await Promise.all([
        groupsApi.getById(id),
        messagesApi.list(id),
        deviceApi.connectedRadio(),
        deviceApi.profile(),
      ]);
      setGroup(g);
      groupsApi.markRead(id).catch(() => {}); // cursor de leitura é local; falha não bloqueia o chat
      setMessages(msgs.map((m) => ({ ...m, state: 'sent' })));
      setRadio(r);
      setMe(profile.name);
      if (Array.isArray(profile.quickMessages) && profile.quickMessages.length) setQuickTexts(profile.quickMessages);
      setStatus('ready');
    } catch (e) {
      setError(e);
      setStatus('error');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Conversa ao vivo: busca o canal a cada 3 s e junta com o que ainda está saindo deste aparelho
  useEffect(() => {
    if (status !== 'ready') return undefined;
    let alive = true;
    const t = setInterval(async () => {
      try {
        const msgs = await messagesApi.list(id);
        if (alive) setMessages((prev) => mergeLive(prev, msgs));
      } catch { /* sem conexão: tenta de novo no próximo ciclo */ }
    }, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [id, status]);

  // Rola até a última mensagem depois que a lista termina de medir (na web o
  // onContentSizeChange chega antes do layout final e para no meio)
  useEffect(() => {
    // scrollToEnd usa a altura estimada da lista; um deslocamento enorme é limitado
    // ao fim real do conteúdo
    const t = setTimeout(() => listRef.current?.scrollToOffset({ offset: 1e7, animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages.length, status]);

  const bytes = byteLength(text);
  const overLimit = bytes > MAX_MESSAGE_BYTES;
  const nearLimit = !overLimit && bytes >= MAX_MESSAGE_BYTES * 0.8;

  const deliver = async (localId, body, extra = {}) => {
    setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, state: 'sending' } : m)));
    try {
      const saved = await messagesApi.send(id, me, body, extra);
      // A atualização ao vivo pode ter trazido a mensagem antes: aí só some a cópia local
      setMessages((prev) => (prev.some((m) => m.id === saved.id)
        ? prev.filter((m) => m.id !== localId)
        : prev.map((m) => (m.id === localId ? { ...saved, state: 'sent' } : m))));
      groupsApi.touch(id).catch(() => {});
    } catch (e) {
      // Resposta perdida (timeout) não é falha: o pacote pode ter saído. Não reenviar sozinho.
      const state = e.kind === 'timeout' ? 'unconfirmed' : 'failed';
      setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, state } : m)));
      say(state === 'unconfirmed'
        ? 'Sem confirmação do rádio. Toque na mensagem para tentar de novo, se precisar.'
        : `${e.message} Toque na mensagem para reenviar.`, 'txfail');
    }
  };

  const send = () => {
    const msg = validateMessage(text);
    if (msg) {
      say(msg, 'check');
      return;
    }
    if (!radio) {
      say('Conecte um rádio para transmitir.', 'check');
      return;
    }
    haptic.tap();
    const body = text.trim();
    setText('');
    post(body);
  };

  // Adiciona a mensagem na tela (otimista) e transmite
  const post = (body, extra = {}) => {
    const localId = `local-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: localId, author: me, mine: true, text: body, ...extra, createdAt: new Date().toISOString(), state: 'sending' },
    ]);
    deliver(localId, body, extra);
  };

  // Mensagem pronta: aparece na conversa como "pendente" por 4 s, com Cancelar
  // na própria bolha (toque errado com luva). Cada uma tem seu tempo; sair do chat
  // não perde nada: o que estiver pendente é transmitido na hora.
  const pending = useRef({}); // id -> { timer, body }
  const meRef = useRef(me);
  meRef.current = me;
  const commit = (pid) => {
    const p = pending.current[pid];
    if (!p) return;
    delete pending.current[pid];
    setMessages((prev) => prev.filter((m) => m.id !== pid));
    if (p.body === null) sendPosition();
    else post(p.body);
  };
  const cancelPending = (pid) => {
    clearTimeout(pending.current[pid]?.timer);
    delete pending.current[pid];
    setMessages((prev) => prev.filter((m) => m.id !== pid));
    haptic.tap();
  };
  const quick = (body, label) => {
    if (!radio) {
      say('Conecte um rádio para transmitir.', 'check');
      return;
    }
    haptic.tap();
    const pid = `pending-${Date.now()}`;
    pending.current[pid] = { body, timer: setTimeout(() => commit(pid), 4000) };
    setMessages((prev) => [
      ...prev,
      { id: pid, author: me, mine: true, text: body ?? label, state: 'pending', createdAt: new Date().toISOString(), until: Date.now() + 4000 },
    ]);
  };
  useEffect(() => () => {
    // Saiu do chat com mensagem pendente: transmite em vez de descartar
    Object.values(pending.current).forEach((p) => {
      clearTimeout(p.timer);
      if (p.body === null) groupsApi.myPosition(id).then((pos) => messagesApi.send(id, meRef.current, '', positionEvent(pos))).catch(() => {});
      else messagesApi.send(id, meRef.current, p.body).catch(() => {});
    });
    pending.current = {};
  }, [id]);

  // SOS: sai na hora (já foi preciso segurar 1 s) e manda a posição junto
  const sendSos = () => {
    if (!radio) {
      say('Sem rádio conectado: o SOS não pode ser transmitido.', 'txfail');
      return;
    }
    haptic.error();
    post(SOS_TEXT);
    sendPosition();
    say('SOS enviado com a sua posição para todo o grupo.', 'tx', {
      duration: 15000,
      action: { label: 'Foi alarme falso', onPress: () => post('Alarme falso: estou bem, desconsiderem o SOS.') },
    });
  };

  const sendPosition = async () => {
    setLocating(true);
    try {
      const pos = await groupsApi.myPosition(id);
      haptic.tap();
      post('', positionEvent(pos));
    } catch (e) {
      say(e.message, 'error');
    } finally {
      setLocating(false);
    }
  };

  const deleteGroup = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: 'Remover grupo?',
      message: `"${group.name}" sai deste celular e do seu rádio. Quem tem o convite continua no canal e pode seguir conversando.`,
      confirmText: 'Remover',
      destructive: true,
    });
    if (!ok) return;
    try {
      await groupsApi.remove(group.id);
      say(`"${group.name}" removido deste celular.`);
      router.back();
    } catch (e) {
      say(e.message, 'error');
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  if (status !== 'ready') {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={back} style={[styles.backBtn, { marginLeft: 8 }]} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={26} color={colors.text} />
        </Pressable>
        {status === 'loading' ? <LoadingView text="Sintonizando o canal" /> : <ErrorView error={error} onRetry={load} />}
      </View>
    );
  }

  const sig = signalInfo(radio?.signal);

  // Pessoas vistas = outros remetentes distintos neste canal (um canal não tem lista de inscritos)
  const seenCount = new Set(messages.filter((m) => !m.mine && m.state !== 'pending').map((m) => m.author)).size;
  const lastMineId = [...messages].reverse().find((m) => m.mine && m.state !== 'pending')?.id;

  const renderItem = ({ item, index }) => {
    const failed = item.state === 'failed' || item.state === 'unconfirmed';
    const prev = messages[index - 1];
    const grouped = prev && prev.author === item.author && prev.mine === item.mine;
    const coords = item.type === 'position' ? { lat: item.lat, lng: item.lng, accuracy: item.accuracy } : null;
    if (item.state === 'pending') {
      return (
        <View style={[styles.msgRow, { justifyContent: 'flex-end' }]}>
          <View style={{ maxWidth: '86%' }}><PendingBubble item={item} onCancel={() => cancelPending(item.id)} /></View>
        </View>
      );
    }
    const day = dayLabel(item.createdAt);
    const showDay = index === 0 || dayLabel(prev?.createdAt) !== day;
    return (
      <View>
        {showDay ? <DayDivider label={day} /> : null}
        <Pressable
          disabled={!failed}
          onPress={() => { haptic.tap(); deliver(item.id, item.text, item.type === 'position' ? positionEvent(item) : {}); }}
          style={[styles.msgRow, item.mine && { justifyContent: 'flex-end' }, grouped && { marginTop: -6 }]}
        >
          {!item.mine ? (
            <View style={{ width: 34 }}>{!grouped ? <Avatar name={item.author} size={34} /> : null}</View>
          ) : null}
          <View style={{ maxWidth: '78%' }}>
            {!item.mine && !grouped ? <Text style={styles.author}>{item.author}</Text> : null}
            {coords ? (
              <CoordCard coords={coords} text={item.text} mine={item.mine} />
            ) : (
              <View
                style={[
                  styles.bubble,
                  item.mine ? styles.bubbleMine : styles.bubbleOther,
                  (item.image || item.imageUri) && styles.bubbleImage,
                  failed && styles.bubbleFailed,
                ]}
              >
                {item.imageUri ? (
                  <ChatPhoto uri={item.imageUri} dim={failed} />
                ) : item.image ? (
                  <Image source={images[item.image]} style={styles.photo} />
                ) : null}
                {item.text ? <Text style={[styles.msgText, item.mine && !failed && styles.msgTextMine]}>{item.text}</Text> : null}
              </View>
            )}
            <View style={[styles.meta, item.mine && { justifyContent: 'flex-end' }]}>
              <Text style={styles.time}>{hourMinute(item.createdAt)}</Text>
              {item.mine ? <SendState state={item.state} showSent={item.id === lastMineId} /> : null}
            </View>
          </View>
        </Pressable>
      </View>
    );
  };

  const filled = Math.min(SEGMENTS, Math.ceil((bytes / MAX_MESSAGE_BYTES) * SEGMENTS));

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Topo opacity={0.07} color={colors.topo} />
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={back} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName} numberOfLines={2} accessibilityRole="header">{group.name}</Text>
          <Text style={type.data} numberOfLines={1}>{group.destination}</Text>
        </View>
        <SosButton onFire={sendSos} onShortTap={() => say('Segure o SOS por 1 segundo para pedir ajuda ao grupo.', 'info', { action: { label: 'Como funciona', onPress: () => router.push('/ajuda') } })} />
        <Pressable
          onPress={() => { haptic.tap(); setMenuOpen((v) => !v); }}
          accessibilityRole="button"
          accessibilityLabel="Mais opções"
          style={styles.moreBtn}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Telemetria do canal */}
      <View style={styles.telemetry}>
        {radio ? <LiveDot size={6} /> : <View style={[styles.deadDot]} />}
        <Text style={[type.data, { color: radio ? colors.text : colors.danger }]}>
          {radio ? radio.name : 'Sem rádio'}
        </Text>
        {radio ? (
          <>
            <Text style={styles.sep}>·</Text>
            <Ionicons name="bluetooth" size={13} color={colors.textMuted} accessibilityLabel="Sinal Bluetooth" />
            <SignalMeter level={sig.level} height={12} />
            <Text style={type.data} numberOfLines={1}>{sig.label}</Text>
          </>
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.push(`/membros/${id}`)}
          style={styles.membersBtn}
          accessibilityRole="button"
          accessibilityLabel={`Pessoas vistas neste grupo: ${seenCount}. Ver equipe, posição e distância`}
        >
          <Ionicons name="people-outline" size={16} color={colors.text} />
          <Text style={[type.data, { color: colors.text }]}>{seenCount === 1 ? '1 pessoa' : `${seenCount} pessoas`}</Text>
        </Pressable>
      </View>

      {menuOpen ? (
        <>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          <View style={[styles.menu, { top: insets.top + 62 }]}>
            <Pressable
              style={styles.menuItem}
              accessibilityRole="menuitem"
              onPress={() => { setMenuOpen(false); router.push(`/membros/${id}`); }}
            >
              <Ionicons name="people-outline" size={17} color={colors.text} />
              <Text style={styles.menuText}>Equipe</Text>
            </Pressable>
            <Pressable
              style={styles.menuItem}
              accessibilityRole="menuitem"
              onPress={() => { setMenuOpen(false); setInviteOpen(true); }}
            >
              <Ionicons name="person-add-outline" size={17} color={colors.text} />
              <Text style={styles.menuText}>Convite do grupo</Text>
            </Pressable>
            <Pressable
              style={styles.menuItem}
              accessibilityRole="menuitem"
              onPress={() => {
                setMenuOpen(false);
                const next = theme === 'sol' ? 'dark' : 'sol';
                applyTheme(next);
                deviceApi.updateProfile({ theme: next }).catch(() => {});
              }}
            >
              <Ionicons name={theme === 'sol' ? 'moon-outline' : 'sunny-outline'} size={17} color={colors.text} />
              <Text style={styles.menuText}>{theme === 'sol' ? 'Modo escuro' : 'Modo sol'}</Text>
            </Pressable>
            <View style={styles.menuRule} />
            <Pressable style={styles.menuItem} onPress={deleteGroup} accessibilityRole="menuitem">
              <Ionicons name="trash-outline" size={17} color={colors.danger} />
              <Text style={[styles.menuText, { color: colors.danger }]}>Remover grupo</Text>
            </Pressable>
          </View>
        </>
      ) : null}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, gap: 14 }}
        onContentSizeChange={() => listRef.current?.scrollToOffset({ offset: 1e7, animated: true })}
        onLayout={() => listRef.current?.scrollToOffset({ offset: 1e7, animated: false })}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: 60, gap: 8 }}>
            <Text style={type.label}>Canal em silêncio</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>Mande a primeira mensagem para o grupo.</Text>
          </View>
        }
      />

      <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]} onLayout={(e) => setComposerH(e.nativeEvent.layout.height)}>
        {!text ? (
          <View style={styles.quickRow}>
            {quickList.map((q, qi) => (
              <Pressable
                key={`${qi}-${q.text}`}
                onPress={() => quick(q.text, q.label)}
                style={({ pressed }) => [styles.quickChip, pressed && { backgroundColor: colors.primarySoft }]}
                accessibilityRole="button"
                accessibilityLabel={`Enviar: ${q.text} (4 segundos para desfazer)`}
              >
                <Ionicons name={q.icon} size={20} color={colors.text} />
                <Text style={styles.quickText} numberOfLines={1}>{q.label}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => quick(null, 'Minha posição')}
              style={({ pressed }) => [styles.quickChip, pressed && { backgroundColor: colors.primarySoft }]}
              accessibilityRole="button"
              accessibilityLabel="Enviar minha posição (4 segundos para cancelar)"
            >
              <Ionicons name="locate" size={20} color={colors.text} />
              <Text style={styles.quickText}>Posição</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.inputRow}>
          <View style={[styles.inputBox, inputFocused && styles.inputBoxFocus, overLimit && styles.inputBoxOver]}>
            <TextInput
              onFocus={() => setInputFocused(true)}
              onKeyPress={(e) => {
                // Web: Enter envia, Shift+Enter quebra a linha
                if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              onBlur={() => setInputFocused(false)}
              dataSet={{ noring: '1' }}
              value={text}
              onChangeText={setText}
              placeholder={radio ? 'Mensagem para o grupo' : 'Conecte um rádio para transmitir'}
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              multiline
              accessibilityLabel="Mensagem"
            />
          </View>
          <Pressable
            onPress={send}
            disabled={!text.trim() || overLimit}
            style={({ pressed }) => [
              styles.sendBtn,
              (!text.trim() || overLimit) && { backgroundColor: colors.surfaceAlt },
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
          >
            <Ionicons name="arrow-up" size={22} color={!text.trim() || overLimit ? colors.textFaint : colors.onPrimary} />
          </Pressable>
        </View>

        {/* Medidor de pacote LoRa */}
        {text ? (
        <View style={styles.packetRow}>
          <Text style={type.label}>Tamanho</Text>
          <View style={styles.packet}>
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.packetSeg,
                  i >= 16 && styles.packetSegTail, // últimos 40 B: segmentos mais altos marcam a reta final
                  i < filled && { backgroundColor: overLimit ? colors.danger : colors.primary },
                  overLimit && styles.packetSegOver,
                ]}
              />
            ))}
          </View>
          {overLimit ? <Ionicons name="alert-circle" size={14} color={colors.danger} /> : null}
          <Text
            style={[type.meta, overLimit && { color: colors.danger }, nearLimit && { color: colors.text }]}
            accessibilityLabel={overLimit
              ? `Mensagem ${bytes - MAX_MESSAGE_BYTES} bytes acima do limite de ${MAX_MESSAGE_BYTES}. Encurte para enviar.`
              : `Cabem mais ${MAX_MESSAGE_BYTES - bytes} bytes nesta mensagem.`}
          >
            {overLimit ? `Encurte ~${bytes - MAX_MESSAGE_BYTES} letras` : nearLimit ? 'Quase cheia' : 'Cabe'}
          </Text>
        </View>
        ) : null}
      </View>
      {inviteOpen && group.inviteCode ? (
        <InviteSheet
          name={group.name}
          code={group.inviteCode}
          onClose={() => setInviteOpen(false)}
          onCopied={() => { setInviteOpen(false); say('Convite copiado. Cole na aba Entrar do outro celular.', 'success'); }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

// Foto anexada. Se o arquivo não abrir (ex.: caminho local de outro aparelho),
// mostra um aviso no lugar de uma caixa vazia.
function ChatPhoto({ uri, dim }) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <View style={[styles.photo, styles.photoBroken]} accessibilityLabel="Foto indisponível neste aparelho">
        <Ionicons name="image-outline" size={22} color={colors.textMuted} />
        <Text style={type.meta}>Foto indisponível</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      onError={() => setBroken(true)}
      style={[styles.photo, dim && { opacity: 0.5 }]}
      accessibilityLabel="Foto enviada no grupo"
    />
  );
}

// Botão SOS: precisa segurar 1 s (o anel enche) para não disparar sem querer.
// Leitor de tela: a ação padrão abre uma confirmação.
// Convite (RF-09): QR code gerado no próprio aparelho (sem serviço web), link para
// copiar e o compartilhamento do sistema. Quem recebe cola o link na aba Entrar.
function InviteSheet({ name, code, onClose, onCopied }) {
  const link = inviteLink(code);
  const copy = async () => { await Clipboard.setStringAsync(link); haptic.tap(); onCopied(); };
  const share = async () => {
    try {
      await Share.share({ message: `Convite para "${name}" no ELO: ${link}` });
    } catch {
      copy(); // sem compartilhamento no sistema (ex.: navegador): copia o link
    }
  };
  return (
    <View style={styles.sheetBackdrop}>
      <Pressable style={styles.sheetScrim} onPress={onClose} accessibilityLabel="Fechar convite" />
      <View style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.sheetHead}>
          <Text style={[type.h3, { flex: 1 }]} accessibilityRole="header">Convite do grupo</Text>
          <Pressable onPress={onClose} style={styles.sheetClose} accessibilityRole="button" accessibilityLabel="Fechar">
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>
        <Text style={type.small}>Mostre o QR para quem está ao seu lado ou mande o link. Funciona sem internet.</Text>
        <View style={styles.qrBox} accessibilityLabel={`QR code do convite de ${name}`}>
          <QRCode value={link} size={180} color="#0B0F11" backgroundColor="#FFFFFF" quietZone={10} />
        </View>
        <Text style={styles.inviteCode} selectable>{link}</Text>
        <View style={styles.sheetActions}>
          <Pressable onPress={copy} style={({ pressed }) => [styles.sheetBtn, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel="Copiar convite">
            <Ionicons name="copy-outline" size={18} color={colors.text} />
            <Text style={styles.sheetBtnText}>Copiar link</Text>
          </Pressable>
          <Pressable onPress={share} style={({ pressed }) => [styles.sheetBtn, styles.sheetBtnMain, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Compartilhar convite">
            <Ionicons name="share-social-outline" size={18} color={colors.onPrimary} />
            <Text style={[styles.sheetBtnText, { color: colors.onPrimary }]}>Compartilhar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Estado do envio (RF-13): o rádio só sabe se o pacote saiu para a rede.
// Nunca "lido" nem "entregue a todos".
function SendState({ state, showSent }) {
  if (state === 'sending') {
    return (
      <View style={styles.stateRow}>
        <ActivityIndicator size={10} color={colors.textMuted} />
        <Text style={styles.time}>Enviando</Text>
      </View>
    );
  }
  if (state === 'failed') {
    return (
      <View style={styles.stateRow}>
        <Ionicons name="alert-circle" size={13} color={colors.danger} />
        <Text style={[styles.time, { color: colors.danger }]}>Falhou · toque para reenviar</Text>
      </View>
    );
  }
  if (state === 'unconfirmed') {
    return (
      <View style={styles.stateRow}>
        <Ionicons name="help-circle" size={13} color={colors.warning} />
        <Text style={[styles.time, { color: colors.warning }]}>Sem confirmação · toque para tentar de novo</Text>
      </View>
    );
  }
  return (
    <View style={styles.stateRow} accessibilityLabel="Enviado à rede">
      <Ionicons name="checkmark" size={14} color={colors.signal} />
      {showSent ? <Text style={styles.time}>Enviado à rede</Text> : null}
    </View>
  );
}

// Evento de posição (equivale ao POSITION_APP do Meshtastic): coordenadas em campos,
// precisão só quando existe medida válida.
function positionEvent(pos) {
  return {
    type: 'position',
    lat: pos.lat,
    lng: pos.lng,
    accuracy: Number.isFinite(pos.accuracy) && pos.accuracy > 0 ? pos.accuracy : null,
  };
}

// Bolha da mensagem pronta antes de sair: contagem regressiva + Cancelar
function PendingBubble({ item, onCancel }) {
  const [left, setLeft] = useState(Math.max(0, Math.ceil((item.until - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((item.until - Date.now()) / 1000))), 250);
    return () => clearInterval(t);
  }, [item.until]);
  return (
    <View style={styles.pending} accessibilityLiveRegion="polite">
      <View style={{ flex: 1 }}>
        <Text style={styles.pendingText}>{item.text}</Text>
        <Text style={styles.pendingMeta}>Sai pelo rádio em {left} s</Text>
      </View>
      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.pendingCancel, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={`Cancelar: ${item.text}`}
      >
        <Ionicons name="close" size={18} color={colors.text} />
        <Text style={styles.pendingCancelText}>Cancelar</Text>
      </Pressable>
    </View>
  );
}

function SosButton({ onFire, onShortTap }) {
  // Ao segurar, o botão vira rosa forte com "SEGURE" e uma barra escura enche por baixo.
  // Quem dispara é o onLongPress (1 s).
  const progress = useRef(new Animated.Value(0)).current;
  const [holding, setHolding] = useState(false);
  const start = () => {
    haptic.tap();
    setHolding(true);
    Animated.timing(progress, { toValue: 1, duration: SOS_HOLD_MS, useNativeDriver: false }).start();
  };
  const reset = () => {
    progress.stopAnimation();
    progress.setValue(0);
    setHolding(false);
  };
  const a11y = async () => {
    const ok = await confirm({ title: 'Enviar SOS?', message: 'O grupo recebe um pedido de ajuda com a sua posição.', confirmText: 'Enviar SOS', destructive: true });
    if (ok) onFire();
  };
  return (
    <Pressable
      onPressIn={start}
      onPressOut={reset}
      onPress={onShortTap}
      onLongPress={() => { reset(); onFire(); }}
      delayLongPress={SOS_HOLD_MS}
      style={[styles.sos, holding && styles.sosHolding]}
      accessibilityRole="button"
      accessibilityLabel="SOS. Segure por 1 segundo para pedir ajuda ao grupo"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={a11y}
    >
      <Animated.View
        style={[styles.sosFill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 68] }) }]}
      />
      <Ionicons name="warning" size={16} color={colors.onDanger} />
      <Text style={styles.sosText}>{holding ? 'Segure' : 'SOS'}</Text>
    </Pressable>
  );
}

function dayLabel(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const now = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, now)) return 'Hoje';
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (same(d, y)) return 'Ontem';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function DayDivider({ label }) {
  return (
    <View style={styles.day}>
      <View style={styles.dayLine} />
      <Text style={type.label}>{label}</Text>
      <View style={styles.dayLine} />
    </View>
  );
}

// Evento de posição vira um cartão com mini mapa topográfico
function CoordCard({ coords, mine }) {
  const toast = useToast();
  const open = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`);
  const copy = async () => {
    await Clipboard.setStringAsync(`${coords.lat}, ${coords.lng}`);
    haptic.tap();
    toast.show('Coordenadas copiadas. Cole no app de GPS ou mapa offline.', 'success');
  };
  return (
    <View style={[styles.coord, mine && { borderColor: colors.primary }]}>
      <View style={styles.coordMap}>
        <Svg width="100%" height="100%" viewBox="120 300 220 110" preserveAspectRatio="xMidYMid slice">
          <Path d={TOPO_PATH} stroke={colors.topo} strokeWidth={1} fill="none" opacity={0.55} />
        </Svg>
        <View style={styles.pin}>
          <View style={styles.pinRing} />
          <View style={styles.pinDot} />
        </View>
      </View>
      <View style={{ padding: 12 }}>
        <Text style={type.label}>{mine ? 'Sua posição' : 'Posição compartilhada'}{coords.accuracy ? ` · ±${coords.accuracy} m` : ''}</Text>
        <Text style={styles.coordValue}>{toDMS(coords.lat, 'N', 'S')}</Text>
        <Text style={styles.coordValue}>{toDMS(coords.lng, 'L', 'O')}</Text>
        <View style={styles.coordActions}>
          <Pressable onPress={copy} style={({ pressed }) => [styles.coordBtn, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel="Copiar coordenadas">
            <Ionicons name="copy-outline" size={16} color={colors.primary} />
            <Text style={styles.coordBtnText}>Copiar</Text>
          </Pressable>
          <Pressable onPress={open} style={({ pressed }) => [styles.coordLink, pressed && { opacity: 0.7 }]} accessibilityRole="link" accessibilityLabel="Abrir no mapa (precisa de internet)">
            <Ionicons name="open-outline" size={14} color={colors.textMuted} />
            <Text style={[type.meta, { textDecorationLine: 'underline' }]}>Mapa (online)</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 14, paddingBottom: 10 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sos: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 48, width: 92, paddingHorizontal: 6,
    overflow: 'hidden', borderRadius: 24, marginRight: 2, borderWidth: 2, borderColor: colors.danger, backgroundColor: colors.danger,
  },
  sosHolding: { borderColor: colors.text },
  sosFill: { position: 'absolute', left: 10, bottom: 6, height: 4, borderRadius: 2, backgroundColor: colors.onDanger },
  sosText: { fontFamily: fonts.display, fontSize: 19, letterSpacing: 1, color: colors.onDanger, textTransform: 'uppercase' },
  groupThumb: { width: 42, height: 42, borderRadius: 10 },
  groupName: { fontFamily: fonts.display, fontSize: 20, lineHeight: 21, color: colors.text, textTransform: 'uppercase', letterSpacing: 0.3 },
  moreBtn: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.control,
    alignItems: 'center', justifyContent: 'center',
  },
  telemetry: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 18, paddingRight: 14,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceGlass,
  },
  deadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger, marginHorizontal: 4 },
  sep: { ...type.data, color: colors.textFaint },
  menu: {
    position: 'absolute', right: 16, zIndex: 10, backgroundColor: colors.surfaceAlt, minWidth: 210,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, paddingVertical: 4, elevation: 12,
    shadowColor: colors.shadow, shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 },
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  menuRule: { height: 1, backgroundColor: colors.line, marginHorizontal: 12 },
  menuText: { color: colors.text, fontSize: 15, fontFamily: fonts.bodyMedium },
  day: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  dayLine: { flex: 1, height: 1, backgroundColor: colors.line },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  author: { fontFamily: fonts.monoMedium, color: colors.textMuted, fontSize: 12, letterSpacing: 0.8, marginBottom: 4, marginLeft: 2, textTransform: 'uppercase' },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleOther: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 4 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleImage: { paddingHorizontal: 0, paddingVertical: 0, overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 0 },
  bubbleFailed: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger, borderStyle: 'dashed' },
  photo: { width: 240, height: 126 },
  photoBroken: { alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed', borderRadius: 16 },
  msgText: { color: colors.text, fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  msgTextMine: { color: colors.onPrimary },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, marginHorizontal: 2 },
  time: { ...type.meta, color: colors.textFaint },
  coord: {
    width: 240, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface,
    overflow: 'hidden', borderBottomLeftRadius: 4,
  },
  coordMap: { height: 84, backgroundColor: colors.surfaceSunk, borderBottomWidth: 1, borderBottomColor: colors.line },
  pin: { position: 'absolute', left: '50%', top: '50%', marginLeft: -11, marginTop: -11, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  pinRing: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.primary },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  sheetBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 50 },
  sheetScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scheme === 'dark' ? 'rgba(0,0,0,0.6)' : 'rgba(30,24,16,0.4)' },
  sheet: {
    padding: 20, paddingBottom: 28, gap: 12, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.control,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center' },
  sheetClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  qrBox: { alignSelf: 'center', padding: 4, borderRadius: radius.md, backgroundColor: '#FFFFFF' },
  inviteCode: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.text, textAlign: 'center' },
  sheetActions: { flexDirection: 'row', gap: 10 },
  sheetBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.control,
  },
  sheetBtnMain: { backgroundColor: colors.primary, borderColor: colors.primary },
  sheetBtnText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  coordActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  coordBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.primaryLine,
  },
  coordBtnText: { ...type.label, color: colors.primary },
  coordLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  coordValue: { fontFamily: fonts.monoMedium, fontSize: 15, color: colors.text, marginTop: 4 },
  composer: { paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surfaceSunk },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  inputBox: {
    flex: 1, minHeight: 46, maxHeight: 110, borderRadius: 14, borderWidth: 1, borderColor: colors.control,
    backgroundColor: colors.surface, paddingHorizontal: 14, justifyContent: 'center',
  },
  input: { color: colors.text, fontSize: 16, lineHeight: 21, fontFamily: fonts.body, paddingVertical: 11, outlineStyle: 'none' },
  inputBoxFocus: { borderColor: colors.focus, borderWidth: 2, paddingHorizontal: 13 },
  inputBoxOver: { borderColor: colors.danger, borderWidth: 2, paddingHorizontal: 13 },
  quickRow: { flexDirection: 'row', gap: 10, paddingBottom: 10 },
  quickChip: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 52, paddingHorizontal: 4,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.control, backgroundColor: colors.surface,
  },
  quickText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  pending: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6, paddingVertical: 6,
    borderRadius: 16, borderBottomRightRadius: 4, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.primary,
  },
  pendingText: { fontFamily: fonts.body, fontSize: 16, color: colors.text },
  pendingMeta: { ...type.meta, marginTop: 2 },
  pendingCancel: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 12,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.control,
  },
  pendingCancelText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  membersBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 10 },
  sendBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  packetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 9, paddingHorizontal: 2 },
  packet: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  packetSeg: { flex: 1, height: 8, borderRadius: 1, backgroundColor: colors.lineStrong },
  packetSegTail: { height: 11 },
  packetSegOver: { height: 14 },
}));
