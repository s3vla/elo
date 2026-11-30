import { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, type, themed } from '../theme';

// Campo com rótulo monoespaçado numerado ("01 · NOME"), contador de caracteres
// e mensagem de erro. Foco = contorno claro/escuro (não laranja);
// erro = contorno rosado de 2 px + ícone de alerta + texto, nunca só cor.
const TextField = forwardRef(function TextField(
  { label, index, required = false, error, hint, right, left, maxLength, value, style, multiline, onFocus, onBlur, ...inputProps },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const count = maxLength ? `${(value ?? '').length}/${maxLength}` : null;

  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={type.label}>
            {index ? <Text style={styles.index}>{index} · </Text> : null}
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
          focused && styles.boxFocus,
          error && styles.boxError,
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
          style={[styles.input, multiline && styles.inputMulti]}
          accessibilityLabel={label}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          {...inputProps}
        />
        {right}
        {error ? (
          <Ionicons name="alert-circle" size={18} color={colors.danger} style={styles.alert} accessibilityElementsHidden />
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

export default TextField;

const styles = themed((colors) => ({
  wrap: { marginBottom: 18 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  index: { color: colors.textFaint },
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
  alert: { marginRight: 12 },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: 13, paddingRight: 14, outlineStyle: 'none' },
  inputMulti: { minHeight: 86, textAlignVertical: 'top' },
  error: { color: colors.danger, fontFamily: fonts.mono, fontSize: 12, marginTop: 7 },
  hint: { color: colors.textFaint, fontFamily: fonts.mono, fontSize: 11, marginTop: 7 },
}));
