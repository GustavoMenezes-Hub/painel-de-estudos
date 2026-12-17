import { ScrollView, Pressable, StyleSheet, Text } from 'react-native';
import { useColors } from '../styles/theme.js';

export function ChoiceChips({ options, value, onChange, label = 'Opções', allowAll = false, allLabel = 'Todas' }) {
  const colors = useColors();
  const items = allowAll ? [{ value: null, label: allLabel }, ...options] : options;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}
      accessibilityLabel={label}>
      {items.map(item => {
        const active = item.value === value;
        return (
          <Pressable key={String(item.value)} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => onChange(item.value)} style={[
              styles.chip, { borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primary : colors.surface },
            ]}>
            <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '700' }}>{item.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderRadius: 22 },
});
