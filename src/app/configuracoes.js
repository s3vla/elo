// Tela 5 — Configurações (abas "Dispositivo" e "Grupo")
// Dispositivo: PATCH /profiles/:id (nome), GET /radios, PUT /profiles/:id (parear/desparear rádio)
// Grupo: PATCH /profiles/:id (localização/intervalo), GET /members, PATCH /members/:id
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { deviceApi } from '../api/deviceApi';
import { groupsApi } from '../api/groupsApi';
import { messagesApi } from '../api/messagesApi';
import Button from '../components/Button';
import TextField from '../components/TextField';
import Tabs from '../components/Tabs';
import SheetHeader from '../components/SheetHeader';
import Avatar from '../components/Avatar';
import Topo from '../components/Topo';
import SignalMeter from '../components/SignalMeter';
import { LiveDot } from '../components/RadioCard';
import { EmptyView, ErrorView, LoadingView } from '../components/StateView';
import { useToast } from '../components/Toast';
import { validateDisplayName } from '../validation/messageValidator';
import { timeShort } from '../utils/format';
import * as Clipboard from 'expo-clipboard';
import { confirm } from '../utils/confirm';
import {
  bearing, distanceMeters, formatDistance, haptic, RADIO_FREQ, signalInfo,
} from '../utils/field';
import { colors, fonts, radius, type, themed } from '../theme';
import { applyTheme, useThemeName } from '../theme/useTheme';

export default function SettingsScreen() {
  useThemeName();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const groupId = params.groupId ?? null; // a aba Grupo só existe quando se vem de um grupo
  const [tab, setTab] = useState(params.tab === 'group' && groupId ? 'group' : 'device');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  return (
    <View style={styles.root}>
      <Topo opacity={0.08} color={colors.topo} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <SheetHeader title="Ajustes" onClose={close} />
        {groupId ? (
          <Tabs
            tabs={[{ key: 'device', label: 'Dispositivo' }, { key: 'group', label: 'Grupo' }]}
            value={tab}
            onChange={setTab}
          />
        ) : null}
        {tab === 'device' ? <DeviceTab /> : <GroupTab groupId={groupId} />}
      </ScrollView>
    </View>
  );
}

// ---------------- Dispositivo ----------------
function DeviceTab() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState(null);
  const [savingName, setSavingName] = useState(false);
  const [radios, setRadios] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [busyRadio, setBusyRadio] = useState(null);
  const [tech, setTech] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [p, r] = await Promise.all([deviceApi.profile(), deviceApi.radios()]);
      setProfile(p);
      setName(p.name);
      setRadios(r);
      setStatus('ready');
    } catch (e) {
      setError(e);
      setStatus('error');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const connected = radios.find((r) => r.connected) ?? null;
  const dirty = profile && name.trim() !== profile.name;

  const saveName = async () => {
    const msg = validateDisplayName(name);
    setNameError(msg);
    if (msg) { haptic.error(); return; }
    if (!dirty) return;
    setSavingName(true);
    try {
      const p = await deviceApi.updateProfile({ name: name.trim(), named: true });
      setProfile(p);
      toast.show(`Agora você aparece como "${p.name}".`);
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setSavingName(false);
    }
  };

  const scan = async () => {
    haptic.tap();
    setScanning(true);
    try {
      setRadios(await deviceApi.radios());
      toast.show('Busca concluída.', 'info');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const connect = async (radio) => {
    if (radio.connected) return;
    if (connected) {
      const ok = await confirm({
        title: `Usar ${radio.name}?`,
        message: `${connected.name} será desconectado. Mensagens em envio podem falhar durante a troca.`,
        confirmText: `Usar ${radio.name}`,
      });
      if (!ok) return;
    }
    haptic.tap();
    setBusyRadio(radio.id);
    try {
      await deviceApi.connectRadio(radio, connected);
      setRadios((prev) => prev.map((r) => ({ ...r, connected: r.id === radio.id })));
      toast.show(`Pareado com ${radio.name}.`);
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setBusyRadio(null);
    }
  };

  const disconnect = async () => {
    const ok = await confirm({
      title: `Desconectar ${connected.name}?`,
      message: 'Sem rádio você não envia nem recebe mensagens do grupo até conectar de novo.',
      confirmText: 'Desconectar',
      destructive: true,
    });
    if (!ok) return;
    setBusyRadio(connected.id);
    try {
      await deviceApi.setRadioConnected(connected, false);
      setRadios((prev) => prev.map((r) => ({ ...r, connected: false })));
      toast.show(`${connected.name} desconectado.`, 'info');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setBusyRadio(null);
    }
  };

  if (status === 'loading') return <LoadingView />;
  if (status === 'error') return <ErrorView error={error} onRetry={load} />;

  const sig = signalInfo(connected?.signal);

  return (
    <View>
      <Text style={styles.label}>Rádio pareado</Text>
      <View style={[styles.instrument, !connected && { borderColor: colors.line }]}>
        <View style={styles.instTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -6 }}>
            {connected ? <LiveDot /> : <View style={styles.offDot} />}
            <Text style={[type.label, { color: connected ? colors.signal : colors.textMuted }]}>
              {busyRadio ? 'Sincronizando rádio' : connected ? 'Pronto' : 'Desconectado'}
            </Text>
          </View>
          <Text style={type.small}>Pelo Bluetooth</Text>
        </View>
        <Text style={styles.instName}>{connected ? connected.name : '— — —'}</Text>
        <View style={styles.instGrid}>
          <Cell label="Sinal Bluetooth" value={connected ? sig.title : '—'} />
          <Cell label="Rádio" value={connected ? (busyRadio ? 'Sincronizando' : 'Pronto') : '—'} />
        </View>
        {connected ? (
          <Pressable
            onPress={() => setTech((v) => !v)}
            style={styles.techToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: tech }}
          >
            <Ionicons name={tech ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
            <Text style={type.small}>Detalhes técnicos</Text>
          </Pressable>
        ) : null}
        {connected && tech ? (
          <Text style={[type.data, { marginTop: 4 }]}>
            Potência {sig.dbm} dBm · Canal {RADIO_FREQ} · Bluetooth LE
          </Text>
        ) : null}
      </View>
      {connected ? (
        <Pressable
          onPress={disconnect}
          disabled={busyRadio !== null}
          style={({ pressed }) => [styles.disconnect, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          {busyRadio === connected.id ? (
            <ActivityIndicator size="small" color={colors.textMuted} />
          ) : (
            <Ionicons name="power" size={16} color={colors.textMuted} />
          )}
          <Text style={styles.disconnectText}>Desconectar rádio</Text>
        </Pressable>
      ) : null}

      <View style={[styles.labelRow, { marginTop: 30 }]}>
        <Text style={styles.label}>Rádios por perto · {radios.length}</Text>
        <Pressable onPress={scan} disabled={scanning} style={styles.scanBtn} accessibilityRole="button" accessibilityLabel="Procurar rádios por perto">
          {scanning ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={14} color={colors.primary} />}
          <Text style={styles.scanText}>{scanning ? 'Procurando' : 'Procurar'}</Text>
        </Pressable>
      </View>
      <View style={styles.list}>
        {radios.map((r, i) => {
          const s = signalInfo(r.signal);
          return (
            <Pressable
              key={r.id}
              style={({ pressed }) => [
                styles.listRow,
                i > 0 && styles.listRowBorder,
                (pressed || busyRadio === r.id) && { backgroundColor: colors.surfaceAlt },
              ]}
              onPress={() => connect(r)}
              disabled={busyRadio !== null}
            >
              <SignalMeter level={s.level} height={18} />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.rowTitle}>{r.name}</Text>
                <Text style={type.small}>Sinal Bluetooth {s.label}</Text>
              </View>
              {busyRadio === r.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : r.connected ? (
                <Text style={[type.label, { color: colors.signal }]}>Em uso</Text>
              ) : (
                <Text style={[type.label, { color: colors.primary }]}>Usar este</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.label, { marginTop: 28 }]}>Seu nome no grupo</Text>
      <View style={[styles.field, nameError && styles.fieldError]}>
        <TextInput
          value={name}
          onChangeText={(t) => { setName(t); if (nameError) setNameError(null); }}
          style={styles.fieldInput}
          maxLength={20}
          onSubmitEditing={saveName}
          accessibilityLabel="Seu nome"
          selectionColor={colors.primary}
        />
        {savingName ? (
          <ActivityIndicator color={colors.primary} />
        ) : dirty ? (
          <Pressable onPress={saveName} hitSlop={10} style={styles.saveChip} accessibilityLabel="Salvar nome">
            <Text style={styles.saveText}>Salvar</Text>
          </Pressable>
        ) : (
          <Ionicons name="pencil" size={16} color={colors.textFaint} />
        )}
      </View>
      {nameError ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <Text style={styles.error}>{nameError}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 28 }}>
        <ScreenMode />
      </View>

      <QuickEditor profile={profile} onSaved={setProfile} />

      <FirmwareReleases />
    </View>
  );
}

// Modo de tela: escuro (padrão) ou sol (claro, alto contraste para luz do dia).
// Muda na hora e fica salvo no perfil (PATCH /profile).
const MODES = [
  { key: 'dark', label: 'Escuro', icon: 'moon-outline', note: 'Noite e pouca luz' },
  { key: 'sol', label: 'Sol', icon: 'sunny-outline', note: 'Alto contraste sob sol forte' },
];

function ScreenMode() {
  const toast = useToast();
  const theme = useThemeName();
  const choose = async (key) => {
    if (key === theme) return;
    haptic.tap();
    const previous = theme;
    applyTheme(key);
    try {
      await deviceApi.updateProfile({ theme: key });
    } catch (e) {
      applyTheme(previous);
      toast.show(e.message, 'error');
    }
  };
  return (
    <View>
      <Text style={styles.label}>Modo de tela</Text>
      <View style={styles.modes} accessibilityRole="radiogroup">
        {MODES.map((m) => {
          const sel = m.key === theme;
          return (
            <Pressable
              key={m.key}
              onPress={() => choose(m.key)}
              style={({ pressed }) => [styles.mode, sel && styles.modeOn, pressed && !sel && { opacity: 0.7 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${m.label}: ${m.note}`}
            >
              <View style={styles.modeTop}>
                <Ionicons name={m.icon} size={20} color={sel ? colors.text : colors.textMuted} />
                <Ionicons
                  name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={sel ? colors.primary : colors.control}
                />
              </View>
              <Text style={[styles.modeTitle, sel && { color: colors.text }]}>{m.label}</Text>
              <Text style={styles.modeNote}>{m.note}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Mensagens prontas do chat: a pessoa escolhe as três frases que mais usa.
// Salvas no perfil (PATCH /profiles/:id, campo quickMessages).
const QUICK_DEFAULTS = ['OK, entendido.', 'Parado aqui.', 'Chegando.'];
function QuickEditor({ profile, onSaved }) {
  const toast = useToast();
  const initial = profile?.quickMessages?.length ? profile.quickMessages : QUICK_DEFAULTS;
  const [texts, setTexts] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = texts.some((t, i) => t !== initial[i]);
  const valid = texts.every((t) => t.trim().length >= 2);
  const save = async () => {
    if (!valid) { toast.show('Cada mensagem precisa de pelo menos 2 letras.', 'check'); return; }
    setSaving(true);
    try {
      const p = await deviceApi.updateProfile({ quickMessages: texts.map((t) => t.trim()) });
      onSaved(p);
      toast.show('Mensagens prontas salvas.');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={{ marginTop: 28 }}>
      <Text style={styles.label}>Mensagens prontas do chat</Text>
      {texts.map((t, i) => (
        <TextField
          key={i}
          label={`Mensagem pronta ${i + 1}`}
          value={t}
          onChangeText={(v) => setTexts((prev) => prev.map((x, j) => (j === i ? v : x)))}
          maxLength={24}
          error={t.trim().length < 2 ? 'Escreva pelo menos 2 letras.' : null}
          style={{ marginBottom: 10 }}
        />
      ))}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <Button
          variant="ghost"
          title="Padrão"
          onPress={() => setTexts(QUICK_DEFAULTS)}
          disabled={texts.every((t, i) => t === QUICK_DEFAULTS[i])}
          style={{ flex: 1 }}
        />
        <Button title="Salvar" onPress={save} loading={saving} disabled={!dirty || !valid} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

// Versões de firmware do Meshtastic (integração REST da disciplina, §8 da especificação):
// consulta manual à API pública de releases do GitHub. Sem internet, mostra a última
// consulta salva. Só informa: não instala nada no rádio nem envia dados da trilha.
const RELEASES_URL = 'https://api.github.com/repos/meshtastic/firmware/releases?per_page=5';
const RELEASES_CACHE = 'elo.firmwareReleases';
function readReleasesCache() {
  try { return JSON.parse(globalThis.localStorage?.getItem(RELEASES_CACHE) ?? 'null'); } catch { return null; }
}
function FirmwareReleases() {
  const [data, setData] = useState(readReleasesCache);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const check = async () => {
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
      if (res.status === 403 || res.status === 429) throw new Error('Limite de consultas do GitHub atingido. Tente mais tarde.');
      if (!res.ok) throw new Error(`O GitHub respondeu com erro ${res.status}.`);
      const list = await res.json();
      const next = {
        checkedAt: new Date().toISOString(),
        releases: list.map((r) => ({ tag: r.tag_name, date: r.published_at, pre: r.prerelease })),
      };
      setData(next);
      try { globalThis.localStorage?.setItem(RELEASES_CACHE, JSON.stringify(next)); } catch { /* sem cache local: segue */ }
    } catch (e) {
      setError(e.name === 'AbortError' || e instanceof TypeError ? 'Sem internet agora. O rádio continua funcionando normalmente.' : e.message);
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  };
  return (
    <View style={{ marginTop: 28 }}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Versões de firmware</Text>
        <Pressable onPress={check} disabled={loading} style={styles.scanBtn} accessibilityRole="button" accessibilityLabel="Consultar versões de firmware no GitHub">
          {loading ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="cloud-download-outline" size={14} color={colors.primary} />}
          <Text style={styles.scanText}>{loading ? 'Consultando' : 'Consultar'}</Text>
        </Pressable>
      </View>
      <Text style={[type.small, { marginBottom: 10 }]}>Lançamentos do Meshtastic no GitHub. Precisa de internet; não instala nada no rádio.</Text>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="cloud-offline-outline" size={14} color={colors.warning} />
          <Text style={[type.small, { flex: 1, color: colors.text }]}>{error}</Text>
        </View>
      ) : null}
      {data?.releases?.length ? (
        <View style={[styles.list, { marginTop: 8 }]}>
          {data.releases.map((r, i) => (
            <View key={r.tag} style={[styles.listRow, i > 0 && styles.listRowBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{r.tag}</Text>
                <Text style={type.small}>{r.date ? new Date(r.date).toLocaleDateString('pt-BR') : 'Data desconhecida'}</Text>
              </View>
              <Text style={[type.label, { color: r.pre ? colors.warning : colors.signal }]}>{r.pre ? 'Pré-lançamento' : 'Estável'}</Text>
            </View>
          ))}
        </View>
      ) : !error ? <Text style={type.small}>Nenhuma consulta feita ainda.</Text> : null}
      {data?.checkedAt ? <Text style={[type.meta, { marginTop: 8 }]}>Consultado em {new Date(data.checkedAt).toLocaleString('pt-BR')}</Text> : null}
    </View>
  );
}

function Cell({ label, value }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={styles.cellValue}>{value}</Text>
    </View>
  );
}

// ---------------- Grupo ----------------
const INTERVALS = [15, 30, 60, 120, 300];
const DIRECTIONS = { N: 'o norte', NE: 'o nordeste', L: 'o leste', SE: 'o sudeste', S: 'o sul', SO: 'o sudoeste', O: 'o oeste', NO: 'o noroeste' };
const shortInterval = (s) => (s < 60 ? `${s}s` : `${s / 60}min`);
const longInterval = (s) => (s < 60 ? `${s} segundos` : s === 60 ? '1 minuto' : `${s / 60} minutos`);

export function GroupTab({ groupId }) {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [authors, setAuthors] = useState([]); // quem já falou no canal
  const [posEvents, setPosEvents] = useState({}); // última posição enviada no chat, por pessoa
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [p, m, g, msgs] = await Promise.all([
        deviceApi.profile(), groupsApi.members(groupId), groupsApi.getById(groupId), messagesApi.list(groupId),
      ]);
      setAuthors([...new Set(msgs.filter((x) => !x.mine).map((x) => x.author))]);
      // Último evento de posição de cada pessoa no canal
      const last = {};
      msgs.filter((x) => x.type === 'position' && Number.isFinite(x.lat) && Number.isFinite(x.lng)).forEach((x) => {
        if (!last[x.author] || new Date(x.createdAt) > new Date(last[x.author].createdAt)) last[x.author] = x;
      });
      setPosEvents(last);
      setProfile(p);
      setGroup(g);
      setMembers(m);
      setStatus('ready');
    } catch (e) {
      setError(e);
      setStatus('error');
    }
  }, [groupId]);

  useEffect(() => { load(); }, [load]);

  // Atualização otimista: muda na tela e desfaz se a API falhar
  const patchProfile = async (data, successMsg) => {
    haptic.tap();
    const previous = profile;
    setProfile({ ...profile, ...data });
    try {
      await deviceApi.updateProfile(data);
      toast.show(successMsg);
    } catch (e) {
      setProfile(previous);
      toast.show(e.message, 'error');
    }
  };

  const sendNow = async () => {
    setSending(true);
    try {
      // Sem posição neste grupo ainda: registra a primeira (POST /members) e depois atualiza
      const meMember = members.find((m) => m.isMe) ?? await groupsApi.myPosition(groupId);
      const updated = { ...(await groupsApi.updateMember(meMember.id, { updatedAt: new Date().toISOString(), accuracy: 5 })), isMe: true };
      setMembers((prev) => (prev.some((m) => m.id === updated.id)
        ? prev.map((m) => (m.id === updated.id ? updated : m))
        : [...prev, updated]));
      toast.show('Posição transmitida para o grupo.', 'tx');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setSending(false);
    }
  };

  if (status === 'loading') return <LoadingView />;
  if (status === 'error') return <ErrorView error={error} onRetry={load} />;

  const me = members.find((m) => m.isMe);
  const on = profile.shareLocation;
  // Para envio desejado a cada 60 s, posição com mais de 3 min já é antiga (RF-18)
  const ageMin = (m) => (m.updatedAt ? (Date.now() - new Date(m.updatedAt).getTime()) / 60000 : Infinity);
  const myStale = me ? ageMin(me) > 3 : false;
  // Posições mais recentes primeiro; você por último (já sabe onde está)
  // Pessoas vistas = quem mandou posição ou mensagem neste canal; sem posição aparece como tal
  const fromEvent = (e) => ({ lat: e.lat, lng: e.lng, accuracy: e.accuracy ?? null, updatedAt: e.createdAt });
  const newer = (m, e) => !m.updatedAt || new Date(e.createdAt) > new Date(m.updatedAt);
  const known = new Set(members.map((m) => m.name));
  const people = [
    ...members.map((m) => (posEvents[m.name] && !m.isMe && newer(m, posEvents[m.name]) ? { ...m, ...fromEvent(posEvents[m.name]) } : m)),
    ...authors.filter((a) => !known.has(a)).map((a) => (posEvents[a]
      ? { id: `msg-${a}`, name: a, isMe: false, ...fromEvent(posEvents[a]) }
      : { id: `msg-${a}`, name: a, isMe: false, noPosition: true })),
  ];
  const others = people.filter((m) => !m.isMe);
  const sorted = [...people].sort((x, y) => (x.isMe - y.isMe) || (!!x.noPosition - !!y.noPosition) || (ageMin(x) - ageMin(y)));

  return (
    <View>
      <View style={styles.groupHead}>
        <Text style={type.h3} numberOfLines={1}>{group?.name}</Text>
        <Text style={type.data} numberOfLines={1}>{group?.destination}</Text>
      </View>
      {myStale ? (
        <View style={styles.staleBanner} accessibilityLiveRegion="polite">
          <Ionicons name="time-outline" size={18} color={colors.warning} />
          <Text style={[type.small, { flex: 1, color: colors.text }]}>
            Sua última posição é de {timeShort(me.updatedAt)} atrás: as distâncias são aproximadas.
          </Text>
          <Pressable
            onPress={sendNow}
            disabled={sending || !on}
            style={({ pressed }) => [styles.staleBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Transmitir minha posição agora"
          >
            {sending ? <ActivityIndicator size="small" color={colors.text} /> : <Ionicons name="navigate" size={16} color={colors.text} />}
            <Text style={styles.staleBtnText}>Transmitir</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {others.length === 1 ? '1 pessoa vista neste grupo' : `${others.length} pessoas vistas neste grupo`}
        </Text>
      </View>
      <Text style={[type.small, { marginTop: -4, marginBottom: 12 }]}>
        Quem mandou mensagem ou posição pelo rádio. Um canal não tem lista de inscritos.
      </Text>
      {others.length === 0 ? <EmptyView text="Nenhuma outra pessoa vista ainda." /> : null}
      <View style={people.length ? styles.list : null}>
        {sorted.map((m, i) => {
          const stale = !m.noPosition && ageMin(m) > 3;
          const dist = me && !m.isMe && !m.noPosition ? distanceMeters(me, m) : null;
          return (
            <View key={m.id} style={[styles.memberRow, i > 0 && styles.listRowBorder]}>
              <Avatar name={m.name} size={42} status={m.noPosition ? null : stale ? colors.warning : colors.signal} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.rowTitle}>
                  {m.name}{m.isMe ? <Text style={styles.you}>  você</Text> : null}
                </Text>
                <View style={styles.memberMeta}>
                  {m.noPosition ? <Ionicons name="location-outline" size={14} color={colors.textMuted} /> : stale ? <Ionicons name="time-outline" size={14} color={colors.warning} /> : null}
                  <Text style={[type.data, stale && { color: colors.warning }]}>
                    {m.noPosition ? 'Sem posição'
                      : !m.updatedAt ? 'Horário da posição desconhecido'
                        : stale ? `Posição antiga · há ${timeShort(m.updatedAt)}`
                          : `${m.accuracy ? `±${m.accuracy} m · ` : ''}há ${timeShort(m.updatedAt)}`}
                  </Text>
                </View>
                {dist !== null ? (
                  <View style={styles.memberMeta} accessibilityLabel={`Direção: ${DIRECTIONS[bearing(me, m)]}`}>
                    <Ionicons name="compass-outline" size={14} color={colors.textMuted} />
                    <Text style={type.data}>Para {DIRECTIONS[bearing(me, m)]}</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={[styles.dist, (stale || myStale) && dist !== null && styles.distOld]}>
                  {dist !== null ? `${stale || myStale ? '~' : ''}${formatDistance(dist)}` : m.isMe ? '' : '—'}
                </Text>
                {m.isMe || m.noPosition ? null : <Pressable
                  style={({ pressed }) => [styles.mapBtn, pressed && { backgroundColor: colors.primarySoft }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Copiar coordenadas de ${m.name}`}
                  onPress={async () => {
                    await Clipboard.setStringAsync(`${m.lat}, ${m.lng}`);
                    haptic.tap();
                    toast.show(`Coordenadas de ${m.name} copiadas.`);
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color={colors.primary} />
                  <Text style={styles.mapText}>Copiar</Text>
                </Pressable>}
              </View>
            </View>
          );
        })}
      </View>

      <Text style={[styles.label, { marginTop: 32 }]}>Minha posição</Text>
      <View style={styles.toggleCard}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.rowTitle}>Compartilhar minha posição</Text>
          <Text style={[type.small, { marginTop: 4 }]}>
            {on ? `Enviando a cada ${longInterval(profile.updateInterval)}.` : 'O grupo não vê onde você está.'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Compartilhar minha posição"
          aria-label="Compartilhar minha posição"
          value={on}
          onValueChange={(v) => patchProfile({ shareLocation: v }, v ? 'Compartilhamento ligado.' : 'Compartilhamento desligado.')}
          trackColor={{ true: colors.primary, false: colors.control }}
          thumbColor={colors.scheme === 'dark' ? colors.text : colors.surface}
          activeThumbColor={colors.scheme === 'dark' ? colors.text : colors.surface}
        />
      </View>

      <Text style={[styles.label, { marginTop: 24 }]}>Intervalo desejado de envio</Text>
      <View style={[styles.intervals, !on && { opacity: 0.4 }]}>
        {INTERVALS.map((s) => {
          const sel = s === profile.updateInterval;
          return (
            <Pressable
              key={s}
              disabled={!on || sel}
              onPress={() => patchProfile({ updateInterval: s }, `Intervalo: ${longInterval(s)}.`)}
              style={[styles.intItem, sel && styles.intItemOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
            >
              <Text style={[styles.intText, sel && { color: colors.text }]}>{shortInterval(s)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>Intervalos curtos gastam mais bateria do rádio.</Text>

      {myStale ? null : <Button
        variant="ghost"
        title="Transmitir posição agora"
        onPress={sendNow}
        loading={sending}
        disabled={!on}
        icon={<Ionicons name="navigate" size={18} color={on ? colors.primary : colors.textFaint} />}
        style={{ marginTop: 16 }}
      />}

    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  label: { ...type.label, marginBottom: 10 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { ...type.small, marginTop: 8 },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.control, backgroundColor: colors.surface,
  },
  fieldError: { borderColor: colors.danger, borderWidth: 2, paddingHorizontal: 13, backgroundColor: colors.dangerSoft },
  fieldInput: { flex: 1, color: colors.text, fontSize: 17, fontFamily: fonts.bodyMedium, paddingVertical: 13, outlineStyle: 'none' },
  saveChip: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  saveText: { color: colors.onPrimary, fontFamily: fonts.displaySemi, fontSize: 15, textTransform: 'uppercase', letterSpacing: 0.6 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  error: { ...type.error, flex: 1 },
  modes: { flexDirection: 'row', gap: 10 },
  mode: {
    flex: 1, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.control,
    backgroundColor: colors.surface,
  },
  modeOn: { borderWidth: 2, padding: 13, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  modeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  modeTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.textMuted, textTransform: 'uppercase' },
  modeNote: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17, color: colors.textMuted, marginTop: 2 },
  instrument: {
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.signalLine, backgroundColor: colors.surface, padding: 16,
  },
  instTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  offDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.idle, marginHorizontal: 6 },
  instName: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50, color: colors.text, marginTop: 6 },
  techToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginTop: 4 },
  instGrid: { flexDirection: 'row', marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  cellLabel: { ...type.label, color: colors.textFaint, marginBottom: 3 },
  cellValue: { fontFamily: fonts.monoMedium, fontSize: 15, color: colors.text },
  scanBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 12, marginTop: -12, marginBottom: -2 },
  disconnect: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 6 },
  disconnectText: { ...type.label, color: colors.textMuted },
  mapBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.primaryLine,
  },
  mapText: { ...type.label, color: colors.primary },
  memberMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  bearing: { fontFamily: fonts.mono, fontSize: 13, color: colors.textMuted },
  scanText: { ...type.label, color: colors.primary },
  list: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  listRowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowTitle: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 15, marginBottom: 2 },
  groupHead: { marginBottom: 16, gap: 2 },
  quickNum: { ...type.label, width: 18 },
  staleBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginBottom: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning,
  },
  distOld: { color: colors.textMuted },
  staleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.control,
  },
  staleBtnText: { ...type.label, color: colors.text },
  toggleCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  intervals: {
    flexDirection: 'row', padding: 3, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line,
  },
  intItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 9 },
  intItemOn: { backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary },
  intText: { fontFamily: fonts.monoMedium, fontSize: 13, color: colors.textMuted },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  you: { ...type.meta, color: colors.textMuted },
  dist: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
}));
