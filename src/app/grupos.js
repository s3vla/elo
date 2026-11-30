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
  { key: 'idle', label: 'Parados' },
];
// Estado do grupo: cor + forma + rótulo, para não depender só da cor
const STATUS_LABEL = { active: 'ativo agora', recent: 'ativo há pouco', idle: 'parado' };
const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

function departureLabel(date) {
  const d = daysUntil(date);
  if (d === null) return null;
  if (d < 0) return 'EM CAMPO';
  if (d === 0) return 'SAI HOJE';
  if (d === 1) return 'SAI AMANHÃ';
  return `SAI EM ${d} D`;
}

export default function GroupsScreen() {
  useThemeName();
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
    haptic.tap();
    const ok = await confirm({
      title: 'Excluir grupo',
      message: `"${group.name}" e todas as mensagens serão apagados para todos os membros.`,
      confirmText: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(group.id);
    try {
      await groupsApi.remove(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      toast.show(`"${group.name}" foi excluído.`);
    } catch (e) {
      toast.show(e.message, 'error');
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
    });
  }, [groups, search, filter]);

  const now = new Date();
  const header = (
    <View>
      <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topBar}>
          <Text style={type.data}>
            {WEEKDAYS[now.getDay()]} · {String(now.getDate()).padStart(2, '0')} {MONTHS[now.getMonth()]}
          </Text>
          <Pressable
            onPress={() => router.push('/configuracoes')}
            hitSlop={12}
            accessibilityLabel="Configurações"
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="options-outline" size={20} color={colors.text} />
          </Pressable>
        </View>
        <Text style={type.label}>Base · {counts.all} grupos</Text>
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
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar grupo ou destino"
            placeholderTextColor={colors.textFaint}
            style={styles.searchInput}
            accessibilityLabel="Buscar grupo"
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Limpar busca">
              <Ionicons name="close" size={16} color={colors.textMuted} />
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
          <Pressable
            onPress={() => router.push('/novo-grupo')}
            hitSlop={10}
            style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="add" size={16} color={colors.primary} />
            <Text style={styles.newGroup}>Novo grupo</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderItem = ({ item, index }) => {
    const st = activityStatus(item.lastActivity);
    const deleting = deletingId === item.id;
    const dep = departureLabel(item.departureDate);
    return (
      <Pressable
        style={({ pressed }) => [styles.row, (pressed || deleting) && { opacity: 0.6, transform: [{ scale: 0.99 }] }]}
        onPress={() => router.push(`/chat/${item.id}`)}
        onLongPress={() => onDelete(item)}
        accessibilityLabel={`${item.name}, ${STATUS_LABEL[st]}, ${timeShort(item.lastActivity)}`}
        delayLongPress={350}
        disabled={deleting}
        accessibilityHint="Toque para abrir o chat. Segure para excluir."
      >
        <Text style={styles.rowIndex}>{String(index + 1).padStart(2, '0')}</Text>
        <Image source={images[item.image] ?? images.thumb1} style={styles.thumb} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {item.members}/{item.maxMembers ?? '—'} MEMB{dep ? `  ·  ${dep}` : ''}
          </Text>
        </View>
        <View style={styles.rowRight}>
          <StatusMark status={st} />
          <Text style={styles.rowTime}>{deleting ? 'apagando…' : timeShort(item.lastActivity)}</Text>
        </View>
      </Pressable>
    );
  };

  let empty = null;
  if (status === 'loading') empty = <LoadingView text="Buscando grupos" />;
  else if (status === 'error') empty = <ErrorView error={error} onRetry={() => load()} />;
  else if (groups.length === 0) empty = <EmptyView title="Nenhum grupo" text="Crie o primeiro grupo e compartilhe o convite com a equipe." />;
  else empty = <EmptyView text={`Nada encontrado para "${search || FILTERS.find((f) => f.key === filter).label}".`} />;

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

// Ativo = ponto cheio · há pouco = anel · parado = traço
function StatusMark({ status }) {
  if (status === 'active') return <View style={[styles.mark, { backgroundColor: colors.signal }]} />;
  if (status === 'recent') return <View style={[styles.mark, styles.markRing]} />;
  return <View style={styles.markDash} />;
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  bgImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { minHeight: 290, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 18 },
  topBar: {
    position: 'absolute', top: 0, left: 24, right: 24, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', marginTop: 52,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.control,
  },
  title: { ...type.h1, fontSize: 64, lineHeight: 62, marginTop: 4 },
  pad: { paddingHorizontal: 24 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 46,
    paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.control,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15, fontFamily: fonts.body, outlineStyle: 'none' },
  segment: {
    flexDirection: 'row', marginTop: 12, padding: 3, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  segItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 8, borderRadius: 9,
  },
  segItemOn: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.lineStrong },
  segText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
  segTextOn: { color: colors.text },
  segCount: { fontFamily: fonts.mono, fontSize: 11, color: colors.textFaint },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 12 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  newGroup: { color: colors.primary, fontFamily: fonts.displaySemi, fontSize: 16, letterSpacing: 0.6, textTransform: 'uppercase' },
  row: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginBottom: 10,
    paddingVertical: 10, paddingRight: 12, paddingLeft: 10, borderRadius: radius.md,
    backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.line,
  },
  rowIndex: { fontFamily: fonts.mono, fontSize: 10, color: colors.textFaint, width: 18, transform: [{ rotate: '-90deg' }] },
  thumb: { width: 54, height: 54, borderRadius: 10, marginRight: 12 },
  rowTitle: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 16 },
  rowMeta: { ...type.data, fontSize: 11, marginTop: 5, letterSpacing: 0.6 },
  rowRight: { alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch', paddingVertical: 4 },
  mark: { width: 9, height: 9, borderRadius: 5 },
  markRing: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.warning },
  markDash: { width: 10, height: 3, borderRadius: 2, marginVertical: 3, backgroundColor: colors.idle },
  rowTime: { fontFamily: fonts.mono, color: colors.textMuted, fontSize: 11 },
  tip: { ...type.data, fontSize: 11, color: colors.textFaint, textAlign: 'center', marginTop: 10 },
}));
