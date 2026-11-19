// Tela 2 — Lista de grupos
// Interações: busca por nome, filtro por atividade, exclusão com confirmação
// (pressionar e segurar), atualizar puxando a lista.
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { groupsApi } from '../api/groupsApi';
import { deviceApi } from '../api/deviceApi';
import RadioCard from '../components/RadioCard';
import { EmptyView, ErrorView, LoadingView } from '../components/StateView';
import { useToast } from '../components/Toast';
import { activityStatus, timeAgo } from '../utils/format';
import { confirm } from '../utils/confirm';
import { colors, images, radius } from '../theme';

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Ativos' },
  { key: 'idle', label: 'Inativos' },
];
const STATUS_COLOR = { active: colors.success, recent: colors.warning, idle: colors.idle };

export default function GroupsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [groups, setGroups] = useState([]);
  const [radio, setRadio] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setStatus('loading');
    try {
      const [list, connected] = await Promise.all([groupsApi.list(), deviceApi.connectedRadio()]);
      setGroups(list);
      setRadio(connected);
      setStatus('ready');
      setError(null);
    } catch (e) {
      setError(e);
      setStatus('error');
    }
  }, []);

  // Recarrega sempre que a tela volta a ficar visível (ex.: depois de criar um grupo)
  useFocusEffect(
    useCallback(() => {
      load({ silent: groups.length > 0 });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load({ silent: true });
    setRefreshing(false);
  };

  const onDelete = async (group) => {
    const ok = await confirm({
      title: 'Excluir grupo',
      message: `Deseja excluir "${group.name}"? Essa ação não pode ser desfeita.`,
      confirmText: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(group.id);
    try {
      await groupsApi.remove(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      toast.show('Grupo excluído.');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (q && !g.name.toLowerCase().includes(q)) return false;
      const st = activityStatus(g.lastActivity);
      if (filter === 'active') return st !== 'idle';
      if (filter === 'idle') return st === 'idle';
      return true;
    });
  }, [groups, search, filter]);

  const header = (
    <View>
      <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
        <Pressable
          style={styles.menu}
          onPress={() => router.push('/configuracoes')}
          hitSlop={12}
          accessibilityLabel="Configurações"
        >
          <Ionicons name="menu" size={30} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Grupos</Text>
      </View>

      <View style={styles.pad}>
        {status !== 'error' ? (
          <RadioCard
            variant="hero"
            radio={radio}
            loading={status === 'loading'}
            onPress={() => router.push('/configuracoes')}
          />
        ) : null}

        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar grupo..."
            placeholderTextColor={colors.textFaint}
            style={styles.searchInput}
            accessibilityLabel="Buscar grupo"
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Limpar busca">
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, filter === f.key && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === f.key }}
            >
              <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.section}>SEUS GRUPOS</Text>
          <Pressable onPress={() => router.push('/novo-grupo')} hitSlop={10}>
            <Text style={styles.newGroup}>+ Novo grupo</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderItem = ({ item }) => {
    const st = activityStatus(item.lastActivity);
    const deleting = deletingId === item.id;
    return (
      <Pressable
        style={({ pressed }) => [styles.row, (pressed || deleting) && { opacity: 0.6 }]}
        onPress={() => router.push(`/chat/${item.id}`)}
        onLongPress={() => onDelete(item)}
        disabled={deleting}
        accessibilityHint="Toque para abrir o chat. Segure para excluir."
      >
        <Image source={images[item.image] ?? images.thumb1} style={styles.thumb} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.rowSub}>{item.members} membros</Text>
        </View>
        <View style={styles.rowRight}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[st] }]} />
          <Text style={styles.rowTime}>{deleting ? 'Excluindo...' : timeAgo(item.lastActivity)}</Text>
        </View>
      </Pressable>
    );
  };

  let empty = null;
  if (status === 'loading') empty = <LoadingView text="Buscando grupos..." />;
  else if (status === 'error') empty = <ErrorView error={error} onRetry={() => load()} />;
  else if (groups.length === 0) empty = <EmptyView text="Você ainda não tem grupos. Crie o primeiro!" />;
  else empty = <EmptyView icon="search" text="Nenhum grupo encontrado com esse filtro." />;

  return (
    <View style={styles.root}>
      {/* Foto de fundo fixa (como no Figma), escurecendo para baixo */}
      <Image source={images.bgGroups} style={styles.bgImg} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(14,19,22,0.05)', 'rgba(14,19,22,0.65)', colors.bg]}
        locations={[0, 0.45, 0.8]}
        style={StyleSheet.absoluteFill}
      />
      <FlatList
        data={status === 'ready' ? visible : []}
        keyExtractor={(g) => String(g.id)}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          status === 'ready' && visible.length > 0 ? (
            <Text style={styles.tip}>Segure um grupo para excluir</Text>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bgImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { height: 300, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 20 },
  menu: { position: 'absolute', right: 24, top: 56 },
  title: { color: colors.text, fontSize: 34, fontWeight: '800' },
  pad: { paddingHorizontal: 24 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 46,
    paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
  },
  chipActive: { backgroundColor: 'rgba(255,90,31,0.15)', borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontSize: 13 },
  chipTextActive: { color: colors.primary, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 12 },
  section: { color: colors.textMuted, fontSize: 12, letterSpacing: 0.5 },
  newGroup: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  row: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginBottom: 10,
    padding: 10, borderRadius: radius.md, backgroundColor: 'rgba(26,33,38,0.88)',
    borderWidth: 1, borderColor: colors.border,
  },
  thumb: { width: 56, height: 56, borderRadius: 10, marginRight: 12 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  rowSub: { color: colors.textMuted, fontSize: 13, marginTop: 4 },
  rowRight: { alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch', paddingVertical: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  rowTime: { color: colors.textMuted, fontSize: 12 },
  tip: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
