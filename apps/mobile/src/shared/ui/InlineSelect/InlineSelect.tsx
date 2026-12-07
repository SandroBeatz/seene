/**
 * Android and web: the current choice as a short word with a chevron, for a section
 * header. A tap opens a small dialog with the options as radio rows; a pick closes it.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Icon } from '@/shared/ui/Icon';
import { Modal } from '@/shared/ui/Modal';
import { RadioCard } from '@/shared/ui/RadioCard';
import { Text } from '@/shared/ui/Text';
import type { InlineSelectProps } from './types';

export function InlineSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: InlineSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const labelOf = (key: T) => options.find((option) => option.value === key)?.label ?? key;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${labelOf(value)}`}
        hitSlop={8}
        style={styles.trigger}>
        <Text variant="captionMedium">{labelOf(value)}</Text>
        <Icon name="chevronDown" size={14} color="content.secondary" />
      </Pressable>
      <Modal visible={open} onRequestClose={() => setOpen(false)} title={label}>
        <View style={styles.options}>
          <RadioCard
            options={options.map((option) => option.value)}
            value={value}
            label={labelOf}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  trigger: { flexDirection: 'row', alignItems: 'center', gap: theme.space[1] },
  options: { marginTop: theme.space[2] },
}));
