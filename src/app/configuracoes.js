// Tela 5 — Configurações (abas "Dispositivo" e "Grupo")
// Dispositivo: PATCH /profile (nome), GET /radios, PUT /radios/:id (conectar/desconectar)
// Grupo: PATCH /profile (localização/intervalo), GET /members, PATCH /members/:id
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { deviceApi } from '../api/deviceApi';
import { groupsApi } from '../api/groupsApi';
import Button from '../components/Button';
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
import {
  bearing, distanceMeters, formatDistance, haptic, RADIO_FREQ, signalInfo,
} from '../utils/field';
import { colors, fonts, radius, type } from '../theme';

export default function SettingsScreen() {
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(params.tab === 'group' ? 'group' : 'device');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  return (
    <View style={styles.root}>
      <Topo opacity={0.08} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <SheetHeader eyebrow="ELO / ajustes" title="Configurações" onClose={close} />
        <Tabs
          tabs={[{ key: 'device', label: 'Dispositivo' }, { key: 'group', label: 'Grupo' }]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'device' ? <DeviceTab /> : <GroupTab groupId={params.groupId ?? 1} />}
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
      const p = await deviceApi.updateProfile({ name: name.trim() });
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
      toast.show('Varredura concluída.', 'info');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const connect = async (radio) => {
    if (radio.connected) return;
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
      <Text style={styles.label}>Indicativo · como o grupo te vê</Text>
      <View style={[styles.field, nameError && { borderColor: colors.danger }]}>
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
      {nameError ? <Text style={styles.error}>↳ {nameError}</Text> : null}

      <Text style={[styles.label, { marginTop: 28 }]}>Rádio pareado</Text>
      <View style={[styles.instrument, !connected && { borderColor: colors.line }]}>
        <View style={styles.instTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -6 }}>
            {connected ? <LiveDot /> : <View style={styles.offDot} />}
            <Text style={[type.label, { color: connected ? colors.signal : colors.textMuted }]}>
              {connected ? 'Conectado' : 'Desconectado'}
            </Text>
          </View>
          <Text style={type.data}>BLE</Text>
        </View>
        <Text style={styles.instName}>{connected ? connected.name : '— — —'}</Text>
        <View style={styles.instGrid}>
          <Cell label="RSSI" value={connected ? `${sig.dbm} dBm` : '—'} />
          <Cell label="FREQ" value={connected ? RADIO_FREQ : '—'} />
          <Cell label="SF" value={connected ? '9' : '—'} />
        </View>
      </View>
      {connected ? (
        <Button
          variant="ghost"
          title="Desconectar"
          onPress={disconnect}
          loading={busyRadio === connected.id}
          style={{ marginTop: 12 }}
        />
      ) : null}

      <View style={[styles.labelRow, { marginTop: 30 }]}>
        <Text style={styles.label}>Rádios por perto · {radios.length}</Text>
        <Pressable onPress={scan} disabled={scanning} hitSlop={10} style={styles.scanBtn} accessibilityLabel="Buscar rádios novamente">
          {scanning ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={14} color={colors.primary} />}
          <Text style={styles.scanText}>{scanning ? 'Varrendo' : 'Varrer'}</Text>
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
                <Text style={type.data}>{s.dbm} dBm · sinal {r.signal}</Text>
              </View>
              {busyRadio === r.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : r.connected ? (
                <Text style={[type.label, { color: colors.signal }]}>Em uso</Text>
              ) : (
                <Text style={[type.label, { color: colors.primary }]}>Parear</Text>
              )}
            </Pressable>
          );
        })}
      </View>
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
const shortInterval = (s) => (s < 60 ? `${s}s` : `${s / 60}min`);
const longInterval = (s) => (s < 60 ? `${s} segundos` : s === 60 ? '1 minuto' : `${s / 60} minutos`);

function GroupTab({ groupId }) {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [p, m] = await Promise.all([deviceApi.profile(), groupsApi.members(groupId)]);
      setProfile(p);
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
    const meMember = members.find((m) => m.isMe);
    if (!meMember) { toast.show('Você não está neste grupo.', 'error'); return; }
    setSending(true);
    try {
      const updated = await groupsApi.updateMember(meMember.id, { updatedAt: new Date().toISOString(), accuracy: 5 });
      setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      toast.show('Posição transmitida para o grupo.');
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

  return (
    <View>
      <View style={styles.toggleCard}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.rowTitle}>Compartilhar minha posição</Text>
          <Text style={[type.small, { marginTop: 4 }]}>
            {on ? `Enviando a cada ${longInterval(profile.updateInterval)}.` : 'O grupo não vê onde você está.'}
          </Text>
        </View>
        <Switch
          value={on}
          onValueChange={(v) => patchProfile({ shareLocation: v }, v ? 'Compartilhamento ligado.' : 'Compartilhamento desligado.')}
          trackColor={{ true: colors.primary, false: colors.lineStrong }}
          thumbColor="#fff"
        />
      </View>

      <Text style={[styles.label, { marginTop: 24 }]}>Intervalo de envio</Text>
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

      <Button
        title="Transmitir posição agora"
        onPress={sendNow}
        loading={sending}
        disabled={!on}
        icon={<Ionicons name="navigate" size={18} color={on ? '#fff' : colors.textFaint} />}
        style={{ marginTop: 20 }}
      />

      <View style={[styles.labelRow, { marginTop: 32 }]}>
        <Text style={styles.label}>Equipe em campo · {members.length}</Text>
        <Text style={type.data}>DIST · DIR</Text>
      </View>
      {members.length === 0 ? <EmptyView text="Ninguém deste grupo está compartilhando posição." /> : null}
      <View style={members.length ? styles.list : null}>
        {members.map((m, i) => {
          const minutes = (Date.now() - new Date(m.updatedAt).getTime()) / 60000;
          const stale = minutes > 5;
          const dist = me && !m.isMe ? distanceMeters(me, m) : null;
          return (
            <View key={m.id} style={[styles.memberRow, i > 0 && styles.listRowBorder]}>
              <Avatar name={m.name} size={42} status={stale ? colors.warning : colors.signal} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.rowTitle}>
                  {m.name}{m.isMe ? <Text style={styles.you}>  você</Text> : null}
                </Text>
                <Text style={[type.data, stale && { color: colors.warning }]}>
                  {stale ? `POSIÇÃO ANTIGA · ${timeShort(m.updatedAt)}` : `±${m.accuracy} m · ${timeShort(m.updatedAt)}`}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={styles.dist}>{dist !== null ? formatDistance(dist) : '—'}</Text>
                <Pressable
                  hitSlop={8}
                  onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lng}`)}
                >
                  <Text style={[type.data, { color: colors.primary }]}>
                    {dist !== null ? `${bearing(me, m)} · ` : ''}MAPA ↗
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  label: { ...type.label, marginBottom: 10 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { fontFamily: fonts.mono, fontSize: 11, color: colors.textFaint, marginTop: 8 },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  fieldInput: { flex: 1, color: colors.text, fontSize: 17, fontFamily: fonts.bodyMedium, paddingVertical: 13 },
  saveChip: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  saveText: { color: '#fff', fontFamily: fonts.displaySemi, fontSize: 15, textTransform: 'uppercase', letterSpacing: 0.6 },
  error: { color: colors.danger, fontFamily: fonts.mono, fontSize: 12, marginTop: 7 },
  instrument: {
    borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(91,211,138,0.35)', backgroundColor: colors.surface, padding: 16,
  },
  instTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  offDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.idle, marginHorizontal: 6 },
  instName: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50, color: colors.text, marginTop: 6 },
  instGrid: { flexDirection: 'row', marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  cellLabel: { fontFamily: fonts.mono, fontSize: 9, letterSpacing: 1.4, color: colors.textFaint, marginBottom: 3 },
  cellValue: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.text },
  scanBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  scanText: { ...type.label, color: colors.primary },
  list: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  listRowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowTitle: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 15, marginBottom: 2 },
  toggleCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  intervals: {
    flexDirection: 'row', padding: 3, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line,
  },
  intItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  intItemOn: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  intText: { fontFamily: fonts.monoMedium, fontSize: 13, color: colors.textMuted },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  you: { fontFamily: fonts.mono, fontSize: 11, color: colors.primary },
  dist: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
});
