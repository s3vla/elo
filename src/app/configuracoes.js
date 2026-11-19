// Tela 5 — Configurações (abas "Dispositivo" e "Grupo")
// Dispositivo: PATCH /profile (nome), GET /radios, PUT /radios/:id (conectar/desconectar)
// Grupo: PATCH /profile (localização/intervalo), GET /members, PATCH /members/:id
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { deviceApi } from '../api/deviceApi';
import { groupsApi } from '../api/groupsApi';
import Button from '../components/Button';
import Tabs from '../components/Tabs';
import SheetHeader from '../components/SheetHeader';
import Avatar from '../components/Avatar';
import { EmptyView, ErrorView, LoadingView } from '../components/StateView';
import { useToast } from '../components/Toast';
import { validateDisplayName } from '../validation/messageValidator';
import { timeAgo } from '../utils/format';
import { colors, radius } from '../theme';

export default function SettingsScreen() {
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(params.tab === 'group' ? 'group' : 'device');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <SheetHeader title="Configurações" onClose={close} />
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
  const [editing, setEditing] = useState(false);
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

  const saveName = async () => {
    const msg = validateDisplayName(name);
    setNameError(msg);
    if (msg) return;
    if (name.trim() === profile.name) { setEditing(false); return; }
    setSavingName(true);
    try {
      const p = await deviceApi.updateProfile({ name: name.trim() });
      setProfile(p);
      setEditing(false);
      toast.show('Nome atualizado.');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setSavingName(false);
    }
  };

  const scan = async () => {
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
    setBusyRadio(radio.id);
    try {
      await deviceApi.connectRadio(radio, connected);
      setRadios((prev) => prev.map((r) => ({ ...r, connected: r.id === radio.id })));
      toast.show(`Conectado ao ${radio.name}.`);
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
      toast.show('Rádio desconectado.', 'info');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setBusyRadio(null);
    }
  };

  if (status === 'loading') return <LoadingView />;
  if (status === 'error') return <ErrorView error={error} onRetry={load} />;

  return (
    <View>
      <Label icon="person-outline" text="Seu nome" />
      <View style={[styles.field, nameError && { borderColor: colors.danger }]}>
        <TextInput
          value={name}
          onChangeText={(t) => { setName(t); setEditing(true); if (nameError) setNameError(null); }}
          style={styles.fieldInput}
          maxLength={20}
          onSubmitEditing={saveName}
          accessibilityLabel="Seu nome"
          selectionColor={colors.primary}
        />
        {savingName ? (
          <ActivityIndicator color={colors.primary} />
        ) : editing ? (
          <Pressable onPress={saveName} hitSlop={10} accessibilityLabel="Salvar nome">
            <Ionicons name="checkmark" size={24} color={colors.primary} />
          </Pressable>
        ) : (
          <Ionicons name="pencil-outline" size={20} color={colors.textMuted} />
        )}
      </View>
      {nameError ? <Text style={styles.error}>{nameError}</Text> : null}

      <Label icon="bluetooth" text="Conexão de rádio" />
      <View style={styles.card}>
        <View style={[styles.dot, { backgroundColor: connected ? colors.success : colors.danger }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{connected ? 'Conectado' : 'Desconectado'}</Text>
          <Text style={styles.cardSub}>
            {connected ? `${connected.name} · Sinal ${connected.signal}` : 'Escolha um rádio abaixo'}
          </Text>
        </View>
      </View>
      {connected ? (
        <Button
          title="Desconectar"
          onPress={disconnect}
          loading={busyRadio === connected.id}
          icon={<MaterialCommunityIcons name="link-variant-off" size={20} color="#fff" />}
          style={{ marginTop: 14 }}
        />
      ) : null}

      <View style={[styles.labelRow, { marginTop: 24 }]}>
        <Label icon="search" text="Buscar rádios" inline />
        <Pressable onPress={scan} disabled={scanning} hitSlop={10} accessibilityLabel="Buscar rádios novamente">
          {scanning ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="sync" size={22} color={colors.text} />}
        </Pressable>
      </View>
      {radios.map((r) => (
        <Pressable
          key={r.id}
          style={[styles.card, { marginBottom: 10 }, busyRadio === r.id && { opacity: 0.6 }]}
          onPress={() => connect(r)}
          disabled={busyRadio !== null}
        >
          <SignalBars signal={r.signal} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{r.name}</Text>
            <Text style={styles.cardSub}>{r.connected ? 'Conectado' : `Sinal ${r.signal}`}</Text>
          </View>
          {busyRadio === r.id ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />}
        </Pressable>
      ))}
    </View>
  );
}

// ---------------- Grupo ----------------
const INTERVALS = [15, 30, 60, 120, 300];
const intervalLabel = (s) => (s < 60 ? `${s} segundos` : s === 60 ? '60 segundos' : `${s / 60} minutos`);

function GroupTab({ groupId }) {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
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
      toast.show('Localização enviada ao grupo.');
    } catch (e) {
      toast.show(e.message, 'error');
    } finally {
      setSending(false);
    }
  };

  if (status === 'loading') return <LoadingView />;
  if (status === 'error') return <ErrorView error={error} onRetry={load} />;

  return (
    <View>
      <View style={styles.labelRow}>
        <Label icon="location-outline" text="Compartilhar minha localização" inline />
        <Switch
          value={profile.shareLocation}
          onValueChange={(v) => patchProfile({ shareLocation: v }, v ? 'Compartilhamento ativado.' : 'Compartilhamento desativado.')}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor="#fff"
        />
      </View>
      <Text style={styles.helper}>Envia sua posição aos membros do grupo.</Text>

      <Label icon="time-outline" text="Intervalo de atualização" />
      <Pressable
        style={[styles.field, !profile.shareLocation && { opacity: 0.5 }]}
        onPress={() => setPickerOpen((v) => !v)}
        disabled={!profile.shareLocation}
      >
        <Text style={[styles.fieldInput, { paddingVertical: 0 }]}>{intervalLabel(profile.updateInterval)}</Text>
        <Ionicons name={pickerOpen ? 'chevron-up' : 'chevron-down'} size={22} color={colors.text} />
      </Pressable>
      {pickerOpen ? (
        <View style={styles.picker}>
          {INTERVALS.map((s) => (
            <Pressable
              key={s}
              style={styles.pickerItem}
              onPress={() => { setPickerOpen(false); patchProfile({ updateInterval: s }, `Intervalo: ${intervalLabel(s)}.`); }}
            >
              <Text style={[styles.pickerText, s === profile.updateInterval && { color: colors.primary, fontWeight: '700' }]}>
                {intervalLabel(s)}
              </Text>
              {s === profile.updateInterval ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      <Button
        title="Enviar localização agora"
        onPress={sendNow}
        loading={sending}
        disabled={!profile.shareLocation}
        icon={<Ionicons name="paper-plane-outline" size={20} color="#fff" />}
        style={{ marginTop: 18 }}
      />

      <Label icon="people-outline" text="Membros do grupo" style={{ marginTop: 26 }} />
      {members.length === 0 ? <EmptyView icon="people-outline" text="Nenhum membro compartilhando localização." /> : null}
      {members.map((m) => {
        const minutes = (Date.now() - new Date(m.updatedAt).getTime()) / 60000;
        const stale = minutes > 5;
        return (
          <View key={m.id} style={[styles.card, { marginBottom: 10, alignItems: 'flex-start' }]}>
            <Avatar name={m.name} size={44} status={stale ? colors.warning : colors.success} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.cardTitle}>
                {m.name} {m.isMe ? <Text style={styles.you}>(você)</Text> : null}
              </Text>
              <Text style={styles.cardSub}>Atualizado {timeAgo(m.updatedAt)}</Text>
              {stale ? (
                <Text style={[styles.cardSub, { color: colors.warning }]}>Posição antiga</Text>
              ) : (
                <Text style={styles.cardSub}>Precisão: ±{m.accuracy} m</Text>
              )}
            </View>
            <Pressable
              style={styles.mapsBtn}
              onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lng}`)}
            >
              <Ionicons name="open-outline" size={14} color={colors.text} />
              <Text style={styles.mapsText}>Abrir no Maps</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

// ---------------- auxiliares ----------------
function Label({ icon, text, inline, style }) {
  return (
    <View style={[styles.label, inline && { marginTop: 0, marginBottom: 0, flex: 1 }, style]}>
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text style={styles.labelText}>{text}</Text>
    </View>
  );
}

function SignalBars({ signal }) {
  const level = { forte: 3, médio: 2, fraco: 1 }[signal] ?? 0;
  const color = { 3: colors.success, 2: colors.warning, 1: colors.danger }[level];
  return (
    <View style={styles.bars}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={[styles.bar, { height: 6 + i * 5, backgroundColor: i <= level ? color : colors.border }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 10 },
  labelText: { color: colors.text, fontSize: 15 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  helper: { color: colors.textMuted, fontSize: 13, marginLeft: 28 },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 16,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  fieldInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 14 },
  error: { color: colors.danger, fontSize: 13, marginTop: 6 },
  card: {
    flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 14 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardSub: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  you: { color: colors.textMuted, fontWeight: '400', fontSize: 13 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, width: 40 },
  bar: { width: 5, borderRadius: 1 },
  picker: {
    marginTop: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt,
  },
  pickerItem: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  pickerText: { color: colors.text, fontSize: 15 },
  mapsBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end',
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: colors.surfaceAlt,
  },
  mapsText: { color: colors.text, fontSize: 12 },
});
