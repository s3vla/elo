import { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

// Campo com rótulo, indicação de obrigatório, contador e mensagem de erro.
const TextField = forwardRef(function TextField(
  { label, required = false, error, hint, right, maxLength, value, style, multiline, ...inputProps },
  ref,
) {
  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}
      <View style={[styles.box, multiline && styles.boxMulti, error && styles.boxError]}>
        <TextInput
          ref={ref}
          value={value}
          maxLength={maxLength}
          multiline={multiline}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.primary}
          style={[styles.input, multiline && styles.inputMulti]}
          accessibilityLabel={label}
          {...inputProps}
        />
        {right}
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={14} color={colors.danger} />
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : hint || maxLength ? (
        <Text style={styles.hint}>
          {hint}
          {hint && maxLength ? '  ·  ' : ''}
          {maxLength ? `${(value ?? '').length}/${maxLength}` : ''}
        </Text>
      ) : null}
    </View>
  );
});

export default TextField;

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  required: { color: colors.primary },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingLeft: 16,
  },
  boxMulti: { alignItems: 'flex-start', minHeight: 96 },
  boxError: { borderColor: colors.danger },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 14, paddingRight: 16 },
  inputMulti: { minHeight: 90, textAlignVertical: 'top' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  error: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.textFaint, fontSize: 12, marginTop: 6, textAlign: 'right' },
});
