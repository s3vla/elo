// Tela 2 — Lista de grupos
// Interações: busca por nome, filtro por atividade, exclusão com confirmação
// (pressionar e segurar), atualizar puxando a lista.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList, Image, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { groupsApi } from '../api/groupsApi';
import { deviceApi } from '../api/deviceApi';
import { messagesApi } from '../api/messagesApi';
import RadioCard from '../components/RadioCard';
import StatusMark, { STATUS_LABEL, STATUS_TEXT } from '../components/StatusMark';
import { applyTheme } from '../theme/useTheme';
import Button from '../components/Button';
import Topo from '../components/Topo';
import { EmptyView, ErrorView, LoadingView } from '../components/StateView';
import { useToast } from '../components/Toast';
import { activityStatus, timeShort } from '../utils/format';
import { daysUntil, haptic } from '../utils/field';
import { confirm } from '../utils/confirm';
import { colors, fonts, images, radius, scrim, type, themed } from '../theme';
import { useThemeName } from '../theme/useTheme';


const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Ativos' },
  { key: 'idle', label: 'Silêncio' },
];
// Estado do grupo: cor + forma + rótulo, para não depender só da cor

function departureLabel(date) {
  const d = daysUntil(date);
  if (d === null) return null;
  if (d < 0) return 'em campo';
  if (d === 0) return 'sai hoje';
  if (d === 1) return 'sai amanhã';
  return `sai em ${d} dias`;
}

export default function GroupsScreen() {
  const theme = useThemeName();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Avisos embaixo, acima do botão Novo grupo: no topo cobririam o título e Sol/Ajuda/Ajustes
  const say = (msg, kind, opts = {}) => toast.show(msg, kind, { bottom: 100, ...opts });

  // Troca rápida escuro/sol, salva no perfil (PATCH /profile)
  const toggleTheme = async () => {
    haptic.tap();
    const next = theme === 'sol' ? 'dark' : 'sol';
    applyTheme(next);
    try { await deviceApi.updateProfile({ theme: next }); } catch (e) { applyTheme(theme); say(e.message, 'error'); }
  };

  const [groups, setGroups] = useState([]);
  const [radio, setRadio] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [searchFocused, setSearchFocused] = useState(false);
  const [rowMenu, setRowMenu] = useState(null); // id do grupo com ações abertas
  const searchRef = useRef(null);

  // Web: "/" vai para a busca, "N" cria grupo, Esc fecha as ações do grupo
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if (e.key === 'Escape') { setRowMenu(null); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); router.push('/novo-grupo'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setStatus('loading');
    try {
      const [list, connected, msgs] = await Promise.all([groupsApi.list(), deviceApi.connectedRadio(), messagesApi.all()]);
      // Por grupo: não lidas (depois do cursor de leitura) e pessoas vistas (remetentes distintos)
      setGroups(list.map((g) => {
        const mine = msgs.filter((m) => m.groupId === g.id);
        const readAt = g.lastReadAt ? new Date(g.lastReadAt).getTime() : 0;
        return {
          ...g,
          unread: mine.filter((m) => !m.mine && new Date(m.createdAt).getTime() > readAt).length,
          seen: new Set(mine.filter((m) => !m.mine).map((m) => m.author)).size,
        };
      }));
      setRadio(connected);
      setStatus('ready');
      setError(null);
    } catch (e) {
      if (silent) return; // atualização de fundo: uma falha de rede não derruba a lista
      setError(e);
      setStatus('error');
    }
  }, []);

  // Recarrega sempre que a tela volta a ficar visível (ex.: depois de criar um grupo)
  // e, enquanto visível, a cada 5 s: mensagens de outras pessoas viram "não lidas" ao vivo
  useFocusEffect(
    useCallback(() => {
      load({ silent: groups.length > 0 });
      const t = setInterval(() => load({ silent: true }), 5000);
      return () => clearInterval(t);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load({ silent: true });
    setRefreshing(false);
  };

  const onDelete = async (group) => {
    haptic.tap();
    const ok = await confirm({
      title: 'Remover grupo?',
      message: `"${group.name}" sai deste celular e do seu rádio. Quem tem o convite continua no canal e pode seguir conversando.`,
      confirmText: 'Remover',
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(group.id);
    try {
      await groupsApi.remove(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      say(`"${group.name}" removido deste celular.`);
    } catch (e) {
      say(e.message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const counts = useMemo(() => {
    const idle = groups.filter((g) => activityStatus(g.lastActivity) === 'idle').length;
    return { all: groups.length, active: groups.length - idle, idle };
  }, [groups]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (q && !g.name.toLowerCase().includes(q) && !(g.destination ?? '').toLowerCase().includes(q)) return false;
      const st = activityStatus(g.lastActivity);
      if (filter === 'active') return st !== 'idle';
      if (filter === 'idle') return st === 'idle';
      return true;
    }).sort((x, y) => (!!y.pinned - !!x.pinned)); // fixados primeiro (ordem estável)
  }, [groups, search, filter]);

  const togglePin = async (group) => {
    haptic.tap();
    setRowMenu(null);
    const pinned = !group.pinned;
    setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, pinned } : g)));
    try {
      await groupsApi.setPinned(group.id, pinned);
      say(pinned ? `"${group.name}" fixado no topo.` : `"${group.name}" desafixado.`);
    } catch (e) {
      setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, pinned: !pinned } : g)));
      say(e.message, 'error');
    }
  };

  const header = (
    <View>
      <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <View style={styles.topBar}>
          <Text style={styles.title} accessibilityRole="header">Grupos</Text>
          <View style={styles.topActions}>
            <Pressable
              onPress={toggleTheme}
              accessibilityRole="button"
              accessibilityLabel={theme === 'sol' ? 'Voltar ao modo escuro' : 'Ligar modo sol, para ler sob sol forte'}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name={theme === 'sol' ? 'moon-outline' : 'sunny-outline'} size={20} color={colors.text} />
              <Text style={styles.iconLabel}>{theme === 'sol' ? 'Escuro' : 'Sol'}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/ajuda')}
              accessibilityRole="button"
              accessibilityLabel="Como funciona"
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="help-circle-outline" size={20} color={colors.text} />
              <Text style={styles.iconLabel}>Ajuda</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/configuracoes')}
              accessibilityRole="button"
              accessibilityLabel="Ajustes"
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="settings-outline" size={20} color={colors.text} />
              <Text style={styles.iconLabel}>Ajustes</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.pad}>
        {status !== 'error' ? (
          <RadioCard
            radio={radio}
            loading={status === 'loading'}
            onPress={() => router.push('/configuracoes')}
          />
        ) : null}

        <View style={[styles.search, searchFocused && styles.searchFocus]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            ref={searchRef}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar grupo ou destino"
            placeholderTextColor={colors.textFaint}
            style={styles.searchInput}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            dataSet={{ noring: '1' }}
            accessibilityLabel="Buscar grupo"
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} style={styles.clearBtn} accessibilityRole="button" accessibilityLabel="Limpar busca">
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.segment}>
          {FILTERS.map((f) => {
            const on = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => { haptic.tap(); setFilter(f.key); }}
                style={[styles.segItem, on && styles.segItemOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>{f.label}</Text>
                <Text style={[styles.segCount, on && { color: colors.text }]}>{counts[f.key]}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionRow}>
          <Text style={type.label}>Seus grupos</Text>
        </View>
      </View>
    </View>
  );

  const renderItem = ({ item, index }) => {
    const st = activityStatus(item.lastActivity);
    const deleting = deletingId === item.id;
    const dep = departureLabel(item.departureDate);
    return (
      <View style={[styles.row, deleting && { opacity: 0.6 }]}>
        <Pressable
          style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}
          onPress={() => router.push(`/chat/${item.id}`)}
          onLongPress={() => onDelete(item)}
          delayLongPress={600}
          disabled={deleting}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${STATUS_LABEL[st]}, ${timeShort(item.lastActivity)}`}
          accessibilityHint="Abre o chat do grupo. Segure para remover."
          accessibilityActions={[{ name: 'activate' }, { name: 'delete', label: `Remover ${item.name}` }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'delete') onDelete(item);
            else router.push(`/chat/${item.id}`);
          }}
        >
          <Image source={images[item.image] ?? images.thumb1} style={styles.thumb} accessibilityIgnoresInvertColors />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {item.pinned ? <Ionicons name="pin" size={14} color={colors.textMuted} accessibilityLabel="Fixado" /> : null}
              <Text style={[styles.rowTitle, { flexShrink: 1 }]} numberOfLines={2}>{item.name}</Text>
            </View>
            <View style={styles.metaRow} accessibilityLabel={`${item.seen === 1 ? '1 pessoa vista' : `${item.seen ?? 0} pessoas vistas`}${dep ? `, ${dep}` : ''}`}>
              <Ionicons name="people-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.rowMeta, { marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>
                {[item.seen ? `${item.seen} ${item.seen === 1 ? 'pessoa' : 'pessoas'}` : null, dep].filter(Boolean).join(' · ') || 'Ninguém visto ainda'}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <StatusMark status={st} />
              <Text style={styles.statusText}>{STATUS_TEXT[st]}</Text>
              <Text style={styles.rowTime}>· {deleting ? 'removendo…' : timeShort(item.lastActivity)}</Text>
              {item.unread ? (
                <View style={styles.unread} accessibilityLabel={`${item.unread} ${item.unread === 1 ? 'mensagem nova' : 'mensagens novas'}`}>
                  <Text style={styles.unreadText}>{item.unread} {item.unread === 1 ? 'nova' : 'novas'}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => { haptic.tap(); setRowMenu((v) => (v === item.id ? null : item.id)); }}
          style={({ pressed }) => [styles.rowMore, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={`Ações de ${item.name}`}
          accessibilityState={{ expanded: rowMenu === item.id }}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
        </Pressable>
        {rowMenu === item.id ? (
          <View style={styles.rowActions}>
            <Pressable onPress={() => togglePin(item)} style={({ pressed }) => [styles.rowAction, pressed && { opacity: 0.7 }]} accessibilityRole="button">
              <Ionicons name={item.pinned ? 'pin' : 'pin-outline'} size={16} color={colors.text} />
              <Text style={styles.rowActionText}>{item.pinned ? 'Desafixar' : 'Fixar no topo'}</Text>
            </Pressable>
            <Pressable onPress={() => { setRowMenu(null); onDelete(item); }} style={({ pressed }) => [styles.rowAction, pressed && { opacity: 0.7 }]} accessibilityRole="button">
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={[styles.rowActionText, { color: colors.danger }]}>Remover</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  let empty = null;
  if (status === 'loading') empty = <LoadingView text="Buscando grupos" />;
  else if (status === 'error') empty = <ErrorView error={error} onRetry={() => load()} />;
  else if (groups.length === 0) empty = <EmptyView title="Nenhum grupo" text="Crie o primeiro grupo e compartilhe o convite com a equipe." />;
  else {
    empty = (
      <EmptyView
        text={`Nada encontrado para "${search || FILTERS.find((f) => f.key === filter).label}".`}
        action={{ label: 'Limpar busca e filtro', onPress: () => { setSearch(''); setFilter('all'); } }}
      />
    );
  }

  return (
    <View style={styles.root}>
      {/* Foto de fundo fixa (como no Figma), escurecendo para baixo + curvas de nível */}
      <Image source={images.bgGroups} style={styles.bgImg} resizeMode="cover" />
      <LinearGradient
        colors={[scrim(colors.veilTop), scrim(0.85), colors.bg]}
        locations={[0, 0.3, 0.55]}
        style={StyleSheet.absoluteFill}
      />
      <Topo opacity={0.12} color={colors.topo} style={{ top: '40%' }} />
      <FlatList
        data={status === 'ready' ? visible : []}
        keyExtractor={(g) => String(g.id)}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingBottom: insets.bottom + 104 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      />

      {/* Ação principal fixa na zona do polegar */}
      <View style={[styles.dock, { paddingBottom: insets.bottom + 14 }]} pointerEvents="box-none">
        <LinearGradient colors={[scrim(0), colors.bg]} locations={[0, 0.45]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Button
          title="Novo grupo"
          onPress={() => router.push('/novo-grupo')}
          icon={<Ionicons name="add" size={22} color={colors.onPrimary} />}
        />
      </View>
    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  bgImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { paddingHorizontal: 24, paddingBottom: 14 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', gap: 6 },
  iconLabel: { ...type.meta, color: colors.text },
  iconBtn: {
    minWidth: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 6,
    backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.control,
  },
  title: { ...type.h1 },
  pad: { paddingHorizontal: 24 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 48,
    paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.control,
  },
  searchInput: { flex: 1, alignSelf: 'stretch', color: colors.text, fontSize: 16, fontFamily: fonts.body, outlineStyle: 'none' },
  segment: {
    flexDirection: 'row', marginTop: 10, padding: 3, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  segItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 44, borderRadius: 9,
  },
  segItemOn: { backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary },
  segText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted },
  segTextOn: { color: colors.text, fontFamily: fonts.bodySemi },
  segCount: { ...type.meta, color: colors.textFaint },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 10 },
  row: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', marginHorizontal: 24, marginBottom: 10, borderRadius: radius.md,
    backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.line,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingLeft: 12, paddingRight: 4 },
  rowMore: { width: 44, alignItems: 'center', justifyContent: 'center' },
  rowActions: { width: '100%', flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line },
  rowAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48 },
  rowActionText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingTop: 28 },
  thumb: { width: 54, height: 54, borderRadius: 10, marginRight: 12 },
  rowTitle: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 16 },
  rowMeta: { ...type.meta, marginTop: 5, letterSpacing: 0 },
  rowRight: { alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch', paddingVertical: 4, marginLeft: 10 },
  unread: { marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primary },
  unreadText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.onPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  statusText: { ...type.meta, color: colors.text },
  searchFocus: { borderColor: colors.focus, borderWidth: 2, paddingHorizontal: 13 },
  clearBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  rowTime: { ...type.meta },
}));
