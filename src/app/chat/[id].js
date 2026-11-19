// Tela 4 — Chat do grupo
// GET /groups/:id e /messages, POST /messages, DELETE /groups/:id (menu ⋮).
// Mensagem que falha fica marcada em vermelho e pode ser reenviada com um toque.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Platform, Pressable,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { groupsApi } from '../../api/groupsApi';
import { messagesApi } from '../../api/messagesApi';
import { deviceApi } from '../../api/deviceApi';
import Avatar from '../../components/Avatar';
import { ErrorView, LoadingView } from '../../components/StateView';
import { useToast } from '../../components/Toast';
import { byteLength, MAX_MESSAGE_BYTES, validateMessage } from '../../validation/messageValidator';
import { hourMinute } from '../../utils/format';
import { confirm } from '../../utils/confirm';
import { colors, images, radius } from '../../theme';

export default function ChatScreen() {
  const { id } = useLocalSearchParams();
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
      setMessages(msgs.map((m) => ({ ...m, state: 'sent' })));
      setRadio(r);
      setMe(profile.name);
      setStatus('ready');
    } catch (e) {
      setError(e);
      setStatus('error');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const bytes = byteLength(text);
  const overLimit = bytes > MAX_MESSAGE_BYTES;

  const deliver = async (localId, body) => {
    setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, state: 'sending' } : m)));
    try {
      const saved = await messagesApi.send(id, me, body);
      setMessages((prev) => prev.map((m) => (m.id === localId ? { ...saved, state: 'sent' } : m)));
      groupsApi.touch(id).catch(() => {});
    } catch (e) {
      setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, state: 'failed' } : m)));
      toast.show(`${e.message} Toque na mensagem para reenviar.`, 'error');
    }
  };

  const send = () => {
    const msg = validateMessage(text);
    if (msg) {
      toast.show(msg, 'error');
      return;
    }
    if (!radio) {
      toast.show('Conecte um rádio para enviar mensagens.', 'error');
      return;
    }
    const body = text.trim();
    const localId = `local-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: localId, author: me, mine: true, text: body, createdAt: new Date().toISOString(), state: 'sending' },
    ]);
    setText('');
    deliver(localId, body);
  };

  const deleteGroup = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: 'Excluir grupo',
      message: `Excluir "${group.name}" para todos os membros?`,
      confirmText: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await groupsApi.remove(group.id);
      toast.show('Grupo excluído.');
      router.back();
    } catch (e) {
      toast.show(e.message, 'error');
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  if (status !== 'ready') {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={back} style={{ paddingHorizontal: 20 }} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </Pressable>
        {status === 'loading' ? <LoadingView text="Carregando conversa..." /> : <ErrorView error={error} onRetry={load} />}
      </View>
    );
  }

  const renderItem = ({ item }) => {
    const failed = item.state === 'failed';
    return (
      <Pressable
        disabled={!failed}
        onPress={() => deliver(item.id, item.text)}
        style={[styles.msgRow, item.mine && { justifyContent: 'flex-end' }]}
      >
        {!item.mine ? <Avatar name={item.author} size={38} /> : null}
        <View
          style={[
            styles.bubble,
            item.mine ? styles.bubbleMine : styles.bubbleOther,
            item.image && styles.bubbleImage,
            failed && styles.bubbleFailed,
          ]}
        >
          {!item.mine ? <Text style={styles.author}>{item.author}</Text> : null}
          {item.image ? <Image source={images[item.image]} style={styles.photo} /> : null}
          {item.text ? <Text style={styles.msgText}>{item.text}</Text> : null}
          <View style={[styles.meta, item.image && styles.metaOnImage]}>
            {failed ? <Text style={styles.failedText}>Falhou · toque para reenviar</Text> : null}
            <Text style={styles.time}>{hourMinute(item.createdAt)}</Text>
            {item.mine ? (
              item.state === 'sending' ? (
                <ActivityIndicator size={10} color="#fff" />
              ) : failed ? (
                <Ionicons name="alert-circle" size={14} color="#fff" />
              ) : (
                <Ionicons name="checkmark-done" size={14} color="rgba(255,255,255,0.85)" />
              )
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={back} hitSlop={12} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </Pressable>
        <Image source={images[group.image] ?? images.thumb1} style={styles.groupThumb} />
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName} numberOfLines={1}>{group.name}</Text>
          <Text style={styles.groupSub}>{group.members} membros</Text>
        </View>
        <Pressable onPress={() => setMenuOpen((v) => !v)} hitSlop={12} accessibilityLabel="Mais opções">
          <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
        </Pressable>
      </View>

      {menuOpen ? (
        <View style={[styles.menu, { top: insets.top + 64 }]}>
          <Pressable style={styles.menuItem} onPress={() => { setMenuOpen(false); router.push(`/configuracoes?tab=group&groupId=${id}`); }}>
            <Ionicons name="location-outline" size={18} color={colors.text} />
            <Text style={styles.menuText}>Localização do grupo</Text>
          </Pressable>
          <Pressable style={styles.menuItem} onPress={deleteGroup}>
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
            <Text style={[styles.menuText, { color: colors.danger }]}>Excluir grupo</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.statusBar}>
        <View style={[styles.dot, { backgroundColor: radio ? colors.success : colors.danger }]} />
        <Text style={styles.statusText}>{radio ? `${radio.name} · Sinal ${radio.signal}` : 'Rádio desconectado'}</Text>
        <View style={{ flex: 1 }} />
        <MaterialCommunityIcons name="account-group-outline" size={20} color={colors.textMuted} />
        <Text style={styles.statusText}>{group.members}</Text>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<Text style={styles.empty}>Nenhuma mensagem ainda. Diga olá!</Text>}
      />

      <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.inputRow}>
          <View style={[styles.inputBox, overLimit && { borderColor: colors.danger }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Digite uma mensagem..."
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              multiline
              accessibilityLabel="Mensagem"
            />
          </View>
          <Pressable
            onPress={send}
            disabled={!text.trim() || overLimit}
            style={[styles.sendBtn, (!text.trim() || overLimit) && { opacity: 0.45 }]}
            accessibilityLabel="Enviar"
          >
            <Ionicons name="send" size={22} color="#fff" />
          </Pressable>
        </View>
        <Text style={[styles.counter, overLimit && { color: colors.danger }]}>
          {bytes} / {MAX_MESSAGE_BYTES} bytes
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  groupThumb: { width: 46, height: 46, borderRadius: 23 },
  groupName: { color: colors.text, fontSize: 17, fontWeight: '700' },
  groupSub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  menu: {
    position: 'absolute', right: 16, zIndex: 10, backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, elevation: 10,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  menuText: { color: colors.text, fontSize: 15 },
  statusBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { color: colors.textMuted, fontSize: 14 },
  msgRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { maxWidth: '76%', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleOther: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  bubbleMine: { backgroundColor: colors.primary },
  bubbleImage: { padding: 0, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  bubbleFailed: { backgroundColor: '#8A2E2E' },
  author: { color: colors.warning, fontWeight: '700', fontSize: 13, marginBottom: 4 },
  photo: { width: 228, height: 120 },
  msgText: { color: colors.text, fontSize: 15, lineHeight: 21 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 4 },
  metaOnImage: { position: 'absolute', right: 8, bottom: 6 },
  time: { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  failedText: { color: '#FFD6D6', fontSize: 11 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 40 },
  composer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#11181C' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  inputBox: {
    flex: 1, minHeight: 46, maxHeight: 110, borderRadius: 23, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, paddingHorizontal: 16, justifyContent: 'center',
  },
  input: { color: colors.text, fontSize: 15, paddingVertical: 10 },
  sendBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  counter: { color: colors.textFaint, fontSize: 12, textAlign: 'right', marginTop: 6, marginRight: 8 },
});
