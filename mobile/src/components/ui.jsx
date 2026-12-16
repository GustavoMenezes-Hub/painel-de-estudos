import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '../styles/theme.js';

export function Screen({ children, publicScreen = false, bottomInset = false }) {
  const colors = useColors();
  const edges = publicScreen ? ['top', 'right', 'bottom', 'left'] : ['left', 'right'];
  if (bottomInset && !publicScreen) edges.push('bottom');
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={styles.content}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Heading({ children, section = false }) {
  const { text } = useColors();
  return <Text accessibilityRole="header" style={[section ? styles.section : styles.heading, { color: text }]}>{children}</Text>;
}

export function Body({ children }) {
  const { muted } = useColors();
  return <Text style={[styles.body, { color: muted }]}>{children}</Text>;
}

export function Card({ children, onPress, accessibilityLabel }) {
  const colors = useColors();
  const style = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
        style={({ pressed }) => [...style, pressed && styles.dim]}>
        {children}
      </Pressable>
    );
  }
  return <View style={style}>{children}</View>;
}

export function Button({ title, onPress, disabled = false, busy = false, variant = 'primary' }) {
  const colors = useColors();
  const secondary = variant === 'secondary';
  const danger = variant === 'danger';
  const color = danger ? colors.danger : secondary ? colors.primary : colors.onPrimary;
  const backgroundColor = danger ? colors.dangerSurface : secondary ? colors.surface : colors.primary;
  const borderColor = danger ? colors.danger : secondary ? colors.border : colors.primary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor },
        (pressed || disabled) && styles.dim,
      ]}>
      {busy ? <ActivityIndicator color={color} /> : <Text style={[styles.buttonText, { color }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, password = false, multiline = false, ...props }) {
  const colors = useColors();
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={[styles.inputBox, { backgroundColor: colors.input, borderColor: focused ? colors.primary : colors.border }]}>
        <TextInput {...props} accessibilityLabel={label} multiline={multiline} secureTextEntry={password && !showPassword}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[styles.input, multiline && styles.multilineInput, { color: colors.text }]}
          placeholderTextColor={colors.muted} />
        {password && (
          <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            onPress={() => setShowPassword(visible => !visible)} style={styles.passwordToggle}>
            <Text style={[styles.label, { color: colors.primary }]}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Notice({ children, success = false }) {
  const colors = useColors();
  if (!children) return null;
  return (
    <Text accessibilityRole={success ? undefined : 'alert'} accessibilityLiveRegion="polite"
      style={[styles.notice, {
        color: success ? colors.success : colors.danger,
        backgroundColor: success ? colors.successSurface : colors.dangerSurface,
      }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 24 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', gap: 16 },
  heading: { fontSize: 29, fontWeight: '800', lineHeight: 35 },
  section: { fontSize: 19, fontWeight: '700', lineHeight: 25 },
  body: { fontSize: 15, lineHeight: 22 },
  card: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 14 },
  button: {
    borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 14,
    paddingVertical: 10, alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.75 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '700' },
  inputBox: { minHeight: 50, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  multilineInput: { minHeight: 96, textAlignVertical: 'top' },
  passwordToggle: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  notice: { padding: 12, borderRadius: 10, fontSize: 14, lineHeight: 20 },
});
