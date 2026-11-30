import { forwardRef, useId, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, type, themed } from '../theme';

// Campo com rótulo monoespaçado ("NOME DO GRUPO *"), contador de caracteres
// e mensagem de erro. Foco = contorno claro/escuro (não laranja);
// erro = contorno rosado de 2 px + ícone de alerta + texto, nunca só cor.
const TextField = forwardRef(function TextField(
  { label, index, required = false, error, hint, right, left, maxLength, value, style, multiline, onFocus, onBlur, ...inputProps },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const id = useId().replace(/:/g, '');
  const errorId = `${id}-erro`;
  const hintId = `${id}-dica`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const count = maxLength ? `${(value ?? '').length}/${maxLength}` : null;

  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={type.label}>
            {label}
            {required ? <Text style={{ color: colors.textMuted }}> *</Text> : null}
          </Text>
          {count && !error ? <Text style={type.label}>{count}</Text> : null}
        </View>
      ) : null}
      <View
        style={[
          styles.box,
          multiline && styles.boxMulti,
          error && styles.boxError,
          focused && styles.boxFocus, // foco por cima do erro: o fundo e o ícone continuam marcando o erro
        ]}
      >
        {left}
        <TextInput
          ref={ref}
          value={value}
          maxLength={maxLength}
          multiline={multiline}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.primary}
          style={[styles.input, multiline && styles.inputMulti, (left || right) && { paddingRight: 2 }]}
          accessibilityLabel={label}
          aria-invalid={!!error}
          aria-required={required}
          aria-describedby={describedBy}
          dataSet={{ noring: '1' }} // a borda do campo já mostra o foco
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          {...inputProps}
        />
        {error ? (
          <Ionicons name="alert-circle" size={18} color={colors.danger} style={styles.alert} accessibilityElementsHidden />
        ) : null}
        {right}
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={15} color={colors.danger} accessibilityElementsHidden />
          <Text nativeID={errorId} style={styles.error} accessibilityLiveRegion="polite">{error}</Text>
        </View>
      ) : null}
      {hint ? <Text nativeID={hintId} style={[styles.hint, error && { marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
});

export default TextField;

const styles = themed((colors) => ({
  wrap: { marginBottom: 18 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.control,
    backgroundColor: colors.surface,
    paddingLeft: 14,
  },
  boxMulti: { alignItems: 'flex-start', minHeight: 92 },
  boxFocus: { borderColor: colors.focus, borderWidth: 2, paddingLeft: 13 },
  boxError: { borderColor: colors.danger, borderWidth: 2, paddingLeft: 13, backgroundColor: colors.dangerSoft },
  alert: { marginRight: 8 },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: 13, paddingRight: 14, outlineStyle: 'none' },
  inputMulti: { minHeight: 86, textAlignVertical: 'top' },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 7 },
  error: { ...type.error, fontFamily: fonts.bodySemi, flex: 1 },
  hint: { ...type.small, marginTop: 7 },
}));
