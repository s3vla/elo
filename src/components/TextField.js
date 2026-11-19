import { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, type } from '../theme';

// Campo com rótulo monoespaçado numerado ("01 · NOME"), foco em laranja,
// contador de caracteres e mensagem de erro.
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
          <Text style={[type.label, error && { color: colors.danger }]}>
            {index ? <Text style={styles.index}>{index} · </Text> : null}
            {label}
            {required ? <Text style={{ color: colors.primary }}> *</Text> : null}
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
      </View>
      {error ? (
        <Text style={styles.error}>↳ {error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

export default TextField;

const styles = StyleSheet.create({
  wrap: { marginBottom: 18 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  index: { color: colors.textFaint },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingLeft: 14,
  },
  boxMulti: { alignItems: 'flex-start', minHeight: 92 },
  boxFocus: { borderColor: colors.primary, backgroundColor: '#171E22' },
  boxError: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: 13, paddingRight: 14 },
  inputMulti: { minHeight: 86, textAlignVertical: 'top' },
  error: { color: colors.danger, fontFamily: fonts.mono, fontSize: 12, marginTop: 7 },
  hint: { color: colors.textFaint, fontFamily: fonts.mono, fontSize: 11, marginTop: 7 },
});
