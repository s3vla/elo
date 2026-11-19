// Tela 3 — Novo grupo (abas "Criar grupo" e "Entrar em grupo")
// Criar: formulário com 6 campos validados -> POST /groups
// Entrar: convite validado -> GET /groups?inviteCode + PATCH /groups/:id
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { groupsApi } from '../api/groupsApi';
import { deviceApi } from '../api/deviceApi';
import Button from '../components/Button';
import TextField from '../components/TextField';
import Tabs from '../components/Tabs';
import RadioCard from '../components/RadioCard';
import SheetHeader from '../components/SheetHeader';
import { useToast } from '../components/Toast';
import {
  emptyGroupForm, GROUP_LIMITS, toGroupPayload, validateField, validateGroup,
} from '../validation/groupValidator';
import { validateInvite } from '../validation/inviteValidator';
import { maskDate, maskPhone } from '../utils/format';
import { colors } from '../theme';

export default function NewGroupScreen() {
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

  const radioBlock = radioError ? (
    <Pressable style={styles.radioError} onPress={loadRadio}>
      <Text style={styles.radioErrorText}>Não foi possível verificar o rádio. Toque para tentar de novo.</Text>
    </Pressable>
  ) : (
    <RadioCard radio={radio} loading={radioLoading} onPress={() => router.push('/configuracoes')} />
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <SheetHeader title="Novo grupo" onClose={close} />
        <Tabs
          tabs={[{ key: 'create', label: 'Criar grupo' }, { key: 'join', label: 'Entrar em grupo' }]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'create' ? (
          <CreateForm radio={radio} radioBlock={radioBlock} onDone={close} />
        ) : (
          <JoinForm radio={radio} radioBlock={radioBlock} onDone={close} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function CreateForm({ radio, radioBlock, onDone }) {
  const toast = useToast();
  const [values, setValues] = useState(emptyGroupForm);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const refs = useRef({});

  const set = (field, text) => {
    const next = { ...values, [field]: text };
    setValues(next);
    // Depois que o usuário saiu do campo uma vez, revalida enquanto digita
    if (touched[field]) setErrors((e) => ({ ...e, [field]: validateField(field, next) }));
  };

  const blur = (field) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors((e) => ({ ...e, [field]: validateField(field, values) }));
  };

  const submit = async () => {
    const found = validateGroup(values);
    setErrors(found);
    setTouched(Object.fromEntries(Object.keys(emptyGroupForm).map((k) => [k, true])));
    const firstInvalid = Object.keys(emptyGroupForm).find((k) => found[k]);
    if (firstInvalid) {
      refs.current[firstInvalid]?.focus();
      toast.show('Corrija os campos destacados.', 'error');
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const group = await groupsApi.create(toGroupPayload(values));
      toast.show(`Grupo "${group.name}" criado!`);
      onDone();
    } catch (e) {
      setServerError(e.message);
      toast.show('Não foi possível criar o grupo.', 'error');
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

  return (
    <View>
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
      <View style={styles.twoCols}>
        <TextField
          style={{ flex: 1.3 }} label="Data de saída" required placeholder="DD/MM/AAAA"
          keyboardType="number-pad" {...field('departureDate', { mask: maskDate })}
        />
        <TextField
          style={{ flex: 1 }} label="Máx. membros" required placeholder="2 a 50"
          keyboardType="number-pad" {...field('maxMembers', { mask: (t) => t.replace(/\D/g, '').slice(0, 3) })}
        />
      </View>
      <TextField
        label="Contato de emergência" required placeholder="(51) 99999-9999"
        keyboardType="phone-pad" {...field('emergencyContact', { mask: maskPhone })}
      />
      <TextField
        label="Descrição" placeholder="Roteiro, ponto de encontro, observações..."
        multiline maxLength={GROUP_LIMITS.descriptionMax} {...field('description')}
      />

      {radioBlock}

      {serverError ? <Text style={styles.serverError}>{serverError} Tente novamente.</Text> : null}

      <Button title="Criar grupo" onPress={submit} loading={saving} disabled={!radio} />
      <Text style={styles.legend}><Text style={{ color: colors.primary }}>*</Text> campos obrigatórios</Text>
    </View>
  );
}

function JoinForm({ radio, radioBlock, onDone }) {
  const toast = useToast();
  const [invite, setInvite] = useState('');
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);

  const paste = async () => {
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
      return;
    }
    setError(null);
    setJoining(true);
    try {
      const group = await groupsApi.joinByInvite(code);
      toast.show(`Você entrou em "${group.name}"!`);
      onDone();
    } catch (e) {
      if (e.isConnectionError) toast.show(e.message, 'error');
      else setError(e.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <View>
      <TextField
        label="Cole o convite do grupo"
        placeholder="elo://convite/..."
        value={invite}
        onChangeText={(t) => { setInvite(t); if (error) setError(null); }}
        autoCapitalize="none"
        autoCorrect={false}
        error={error}
        right={
          <Pressable onPress={paste} style={styles.paste} accessibilityRole="button">
            <Text style={styles.pasteText}>Colar</Text>
          </Pressable>
        }
      />
      {radioBlock}
      <Button title="Entrar no grupo" onPress={submit} loading={joining} disabled={!radio} />
      <Text style={styles.legend}>Exemplo: elo://convite/serra-azul-a8k2x</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24 },
  twoCols: { flexDirection: 'row', gap: 12 },
  paste: {
    alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 16,
    borderLeftWidth: 1, borderLeftColor: colors.border,
  },
  pasteText: { color: colors.primary, fontWeight: '700' },
  legend: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 12 },
  serverError: { color: colors.danger, fontSize: 13, marginBottom: 12, textAlign: 'center' },
  radioError: {
    padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.danger, marginBottom: 20,
  },
  radioErrorText: { color: colors.danger, fontSize: 13 },
});
