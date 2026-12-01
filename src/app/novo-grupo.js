// Tela 3 — Novo grupo (abas "Criar grupo" e "Entrar em grupo")
// Criar: formulário com 6 campos validados -> POST /groups
// Entrar: convite validado -> GET /groups?inviteCode + PATCH /groups/:id
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { groupsApi } from '../api/groupsApi';
import { deviceApi } from '../api/deviceApi';
import Button from '../components/Button';
import TextField from '../components/TextField';
import Tabs from '../components/Tabs';
import RadioCard from '../components/RadioCard';
import SheetHeader from '../components/SheetHeader';
import Topo from '../components/Topo';
import { useToast } from '../components/Toast';
import {
  emptyGroupForm, GROUP_LIMITS, toGroupPayload, validateField, validateGroup,
} from '../validation/groupValidator';
import { validateInvite } from '../validation/inviteValidator';
import { maskDate, maskPhone } from '../utils/format';
import { haptic } from '../utils/field';
import { colors, fonts, radius, type, themed } from '../theme';
import { useThemeName } from '../theme/useTheme';

export default function NewGroupScreen() {
  useThemeName();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('create');
  const [radio, setRadio] = useState(null);
  const [radioLoading, setRadioLoading] = useState(true);
  const [radioError, setRadioError] = useState(null);

  const loadRadio = useCallback(async () => {
    setRadioLoading(true);
    try {
      setRadio(await deviceApi.connectedRadio());
      setRadioError(null);
    } catch (e) {
      setRadioError(e);
    } finally {
      setRadioLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadRadio(); }, [loadRadio]));

  const close = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));

  const radioBlock = (
    <View style={{ marginTop: 6 }}>
      <Text style={[type.label, { marginBottom: 8 }]}>Rádio de transmissão</Text>
      {radioError ? (
        <Pressable style={styles.radioError} onPress={loadRadio}>
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={styles.radioErrorText}>Não deu para verificar o rádio. Toque para tentar de novo.</Text>
        </Pressable>
      ) : (
        <RadioCard radio={radio} loading={radioLoading} onPress={() => router.push('/configuracoes')} />
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Topo opacity={0.08} color={colors.topo} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <SheetHeader title="Novo grupo" onClose={close} />
        <Tabs
          tabs={[{ key: 'create', label: 'Criar' }, { key: 'join', label: 'Entrar' }]}
          value={tab}
          onChange={setTab}
        />
        {/* As duas abas ficam montadas: trocar de aba não apaga o que foi digitado */}
        <View style={tab === 'create' ? null : styles.hidden}>
          <CreateForm radio={radio} radioBlock={radioBlock} onDone={close} />
        </View>
        <View style={tab === 'join' ? null : styles.hidden}>
          <JoinForm radio={radio} radioBlock={radioBlock} onDone={close} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const nextWeekday = (wd) => { const d = new Date(); d.setDate(d.getDate() + ((wd - d.getDay() + 7) % 7 || 7)); return d; };
const DATE_SHORTCUTS = [
  { label: 'Amanhã', date: () => addDays(1) },
  { label: 'Sábado', date: () => nextWeekday(6) },
  { label: 'Em 1 semana', date: () => addDays(7) },
];

function Section({ n, title, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionNum}>{n}</Text>
        <Text style={type.h3}>{title}</Text>
        <View style={styles.sectionRule} />
      </View>
      {children}
    </View>
  );
}

function CreateForm({ radio, radioBlock, onDone }) {
  const toast = useToast();
  const [values, setValues] = useState(emptyGroupForm);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [invalidCount, setInvalidCount] = useState(0);
  const refs = useRef({});

  const set = (field, text) => {
    const next = { ...values, [field]: text };
    setValues(next);
    // Depois que o usuário saiu do campo uma vez, revalida enquanto digita
    if (touched[field]) setErrors((e) => ({ ...e, [field]: validateField(field, next) }));
  };

  // Ao sair de um campo vazio não acusa erro (só no envio): evita que a mensagem
  // apareça, empurre o botão e o toque em "Criar grupo" caia no lugar errado.
  const blur = (field) => {
    if (!String(values[field] ?? '').trim() && invalidCount === 0) return;
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors((e) => ({ ...e, [field]: validateField(field, values) }));
  };

  // Atalhos de data: preenchem DD/MM/AAAA sem digitar (luva, pressa)
  const pickDate = (d) => {
    haptic.tap();
    const v = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const next = { ...values, departureDate: v };
    setValues(next);
    setTouched((t) => ({ ...t, departureDate: true }));
    setErrors((e) => ({ ...e, departureDate: validateField('departureDate', next) }));
  };

  // Botões − / + do campo de membros (o campo continua aceitando digitação)
  const step = (delta) => {
    haptic.tap();
    const current = Number(values.maxMembers) || 0;
    const next = Math.min(GROUP_LIMITS.membersMax, Math.max(GROUP_LIMITS.membersMin, current + delta));
    setTouched((t) => ({ ...t, maxMembers: true }));
    const nextValues = { ...values, maxMembers: String(next) };
    setValues(nextValues);
    setErrors((e) => ({ ...e, maxMembers: validateField('maxMembers', nextValues) }));
  };

  const submit = async () => {
    const found = validateGroup(values);
    setErrors(found);
    setTouched(Object.fromEntries(Object.keys(emptyGroupForm).map((k) => [k, true])));
    const invalid = Object.keys(emptyGroupForm).filter((k) => found[k]);
    setInvalidCount(invalid.length);
    if (invalid.length) {
      // Sem toast aqui: ele cobriria justamente o campo que recebe o foco.
      haptic.error();
      refs.current[invalid[0]]?.focus();
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const group = await groupsApi.create(toGroupPayload(values));
      // Sem aviso no topo (cobriria o cabeçalho do chat): o painel do convite confirma a criação.
      // Vai direto ao chat do grupo novo com o convite aberto para compartilhar
      router.replace(`/chat/${group.id}?convite=1`);
    } catch (e) {
      setServerError(e.message);
      toast.show('O grupo não foi criado.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const field = (name, props) => ({
    ref: (r) => { refs.current[name] = r; },
    value: values[name],
    error: errors[name],
    onBlur: () => blur(name),
    ...props,
    onChangeText: (t) => set(name, props?.mask ? props.mask(t) : t),
  });

  const stepBtn = (delta, icon) => (
    <Pressable
      onPress={() => step(delta)}
      style={({ pressed }) => [styles.stepBtn, pressed && { backgroundColor: colors.surfaceAlt }]}
      accessibilityLabel={delta > 0 ? 'Aumentar membros' : 'Diminuir membros'}
    >
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );

  return (
    <View>
      {invalidCount > 0 && Object.values(errors).some(Boolean) ? (
        <View style={styles.serverError} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text style={styles.serverErrorText}>
            {Object.values(errors).filter(Boolean).length > 1
              ? `Revise os ${Object.values(errors).filter(Boolean).length} campos destacados abaixo.`
              : 'Revise o campo destacado abaixo.'}
          </Text>
        </View>
      ) : null}

      <Section n="A" title="Expedição">
        <TextField
          label="Nome do grupo" required placeholder="Ex.: Expedição Serra Azul"
          maxLength={GROUP_LIMITS.nameMax} returnKeyType="next"
          onSubmitEditing={() => refs.current.destination?.focus()}
          {...field('name')}
        />
        <TextField
          label="Destino / trilha" required placeholder="Ex.: Pico da Serra Azul"
          returnKeyType="next" onSubmitEditing={() => refs.current.departureDate?.focus()}
          {...field('destination')}
        />
        <TextField
          label="Notas" placeholder="Roteiro, ponto de encontro, o que levar"
          multiline maxLength={GROUP_LIMITS.descriptionMax} {...field('description')}
        />
      </Section>

      <Section n="B" title="Logística">
        <View style={styles.twoCols}>
          <TextField
            style={{ flex: 1, marginBottom: 10 }} label="Saída" required placeholder="DD/MM/AAAA"
            keyboardType="number-pad" {...field('departureDate', { mask: maskDate })}
          />
          <View style={styles.dateChips}>
            {DATE_SHORTCUTS.map((d) => (
              <Pressable
                key={d.label}
                onPress={() => pickDate(d.date())}
                style={({ pressed }) => [styles.dateChip, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`Saída: ${d.label}`}
              >
                <Text style={styles.dateChipText}>{d.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextField
            style={{ flex: 1 }} label="Vagas" required placeholder="2–50"
            keyboardType="number-pad" textAlign="center"
            left={stepBtn(-1, 'remove')}
            right={stepBtn(1, 'add')}
            {...field('maxMembers', { mask: (t) => t.replace(/\D/g, '').slice(0, 3) })}
          />
        </View>
      </Section>

      <Section n="C" title="Segurança">
        <TextField
          label="Contato de emergência" required placeholder="(DDD) número"
          keyboardType="phone-pad" hint="Quem fica na cidade e deve ser avisado se algo der errado."
          {...field('emergencyContact', { mask: maskPhone })}
        />
      </Section>

      {radioBlock}


      {serverError ? (
        <View style={styles.serverError}>
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <Text style={styles.serverErrorText}>{serverError} Tente novamente.</Text>
        </View>
      ) : null}

      <Button
        title={radio ? 'Criar grupo' : 'Conectar rádio'}
        onPress={radio ? submit : () => router.push('/configuracoes')}
        loading={saving}
        variant={radio ? 'primary' : 'ghost'}
      />
      <Text style={styles.legend}>* obrigatório</Text>
    </View>
  );
}

function JoinForm({ radio, radioBlock, onDone }) {
  const toast = useToast();
  const [invite, setInvite] = useState('');
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);
  const [preview, setPreview] = useState(null); // { status: 'loading' | 'found' | 'missing', group }

  // Prévia (RF-09): assim que o link é válido, mostra qual canal será adicionado
  useEffect(() => {
    const { code } = validateInvite(invite);
    if (!code) { setPreview(null); return undefined; }
    let alive = true;
    setPreview({ status: 'loading' });
    groupsApi.previewInvite(code)
      .then((g) => { if (alive) setPreview(g ? { status: 'found', group: g } : { status: 'missing' }); })
      .catch(() => { if (alive) setPreview(null); });
    return () => { alive = false; };
  }, [invite]);

  const paste = async () => {
    haptic.tap();
    const text = await Clipboard.getStringAsync();
    if (!text) {
      toast.show('A área de transferência está vazia.', 'info');
      return;
    }
    setInvite(text.trim());
    setError(null);
  };

  const submit = async () => {
    const { code, error: msg } = validateInvite(invite);
    if (msg) {
      setError(msg);
      haptic.error();
      return;
    }
    setError(null);
    setJoining(true);
    try {
      const group = await groupsApi.joinByInvite(code);
      toast.show(group.alreadyMember ? `Você já está em "${group.name}".` : `Você entrou em "${group.name}".`);
      router.replace(`/chat/${group.id}`);
    } catch (e) {
      if (e.isConnectionError) toast.show(e.message, 'error');
      else { setError(e.message); haptic.error(); }
    } finally {
      setJoining(false);
    }
  };

  return (
    <View>
      <Text style={[type.body, { color: colors.textMuted, marginBottom: 20 }]}>
        Peça o convite para quem criou o grupo: copie o link ou leia o QR code no celular da pessoa.
      </Text>
      <TextField
        label="Convite do grupo"
        placeholder="https://meshtastic.org/e/#..."
        value={invite}
        onChangeText={(t) => { setInvite(t); if (error) setError(null); }}
        autoCapitalize="none"
        autoCorrect={false}
        error={error}
        hint="É o link do convite, por exemplo https://meshtastic.org/e/#serra-azul-a8k2x. Funciona sem internet."
        right={
          <Pressable onPress={paste} style={styles.paste} accessibilityRole="button">
            <Text style={styles.pasteText}>Colar</Text>
          </Pressable>
        }
      />
      {preview ? (
        <View style={styles.preview} accessibilityLiveRegion="polite">
          {preview.status === 'loading' ? (
            <Text style={type.small}>Lendo o convite…</Text>
          ) : preview.status === 'missing' ? (
            <View style={styles.previewRow}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={[type.small, { flex: 1, color: colors.text }]}>Nenhum grupo com este convite.</Text>
            </View>
          ) : (
            <>
              <Text style={type.label}>{preview.group.alreadyMember ? 'Você já está neste grupo' : 'Canal que será adicionado'}</Text>
              <Text style={styles.previewName}>{preview.group.name}</Text>
              <Text style={type.small}>{preview.group.destination}</Text>
              <Text style={[type.small, { marginTop: 6 }]}>
                {preview.group.alreadyMember
                  ? 'O canal já está no seu rádio. Nada muda: é só abrir a conversa.'
                  : 'Entra como canal extra no seu rádio; os outros grupos continuam.'}
              </Text>
            </>
          )}
        </View>
      ) : null}
      {radioBlock}
      <Button
        title={radio
          ? (preview?.status === 'found'
            ? (preview.group.alreadyMember ? 'Abrir conversa' : `Entrar em ${preview.group.name}`)
            : 'Entrar no grupo')
          : 'Conectar rádio'}
        onPress={radio ? submit : () => router.push('/configuracoes')}
        loading={joining}
        variant={radio ? 'primary' : 'ghost'}
      />
    </View>
  );
}

const styles = themed((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24 },
  hidden: { display: 'none' },
  section: { marginBottom: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  sectionNum: {
    fontFamily: fonts.monoMedium, fontSize: 12, color: colors.textMuted, width: 24, height: 24,
    lineHeight: 22, textAlign: 'center', borderWidth: 1, borderColor: colors.control, borderRadius: 4,
  },
  sectionRule: { flex: 1, height: 1, backgroundColor: colors.line },
  twoCols: { gap: 0 },
  dateChips: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 18 },
  dateChip: {
    minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.control, backgroundColor: colors.surface,
  },
  dateChipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  stepBtn: {
    width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginVertical: 4,
    borderRadius: 8,
  },
  preview: {
    padding: 14, marginBottom: 18, borderRadius: radius.md, borderWidth: 1, borderColor: colors.control,
    backgroundColor: colors.surface, gap: 2,
  },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewName: { fontFamily: fonts.display, fontSize: 22, color: colors.text, textTransform: 'uppercase' },
  paste: {
    alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 16,
    borderLeftWidth: 1, borderLeftColor: colors.line,
  },
  pasteText: { color: colors.primary, fontFamily: fonts.displaySemi, fontSize: 16, letterSpacing: 0.6, textTransform: 'uppercase' },
  legend: { ...type.small, textAlign: 'center', marginTop: 12 },
  serverError: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  serverErrorText: { ...type.error, flex: 1 },
  radioError: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 14, borderRadius: radius.md, borderWidth: 2, borderColor: colors.danger, backgroundColor: colors.dangerSoft, marginBottom: 20,
  },
  radioErrorText: { ...type.small, flex: 1, color: colors.text },
}));
