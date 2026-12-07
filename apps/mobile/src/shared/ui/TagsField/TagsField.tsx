/**
 * Tags as chips: the chosen ones (tap to remove), ready-made suggestions (tap to add)
 * and "+ Добавить" for one's own. The caller owns the rules (limit, duplicates).
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Button } from '@/shared/ui/Button';
import { Chip } from '@/shared/ui/Chip';
import { ChipRow } from '@/shared/ui/ChipRow';
import { Input } from '@/shared/ui/Input';

export interface TagsFieldProps {
  tags: readonly string[];
  /** Offered with a tap; leave out the ones already chosen. */
  suggestions?: readonly string[];
  /** false hides the suggestions and "+ Добавить" (the limit is reached). */
  canAdd?: boolean;
  onAdd: (tag: string) => void;
  onRemove: (tag: string) => void;
}

export function TagsField({
  tags,
  suggestions = [],
  canAdd = true,
  onAdd,
  onRemove,
}: TagsFieldProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const room = canAdd;

  const commit = (value: string) => {
    onAdd(value);
    setText('');
  };

  return (
    <>
      <ChipRow>
        {tags.map((tag) => (
          <Chip
            key={tag}
            size="filter"
            shape="pill"
            label={tag}
            icon="close"
            selected
            accessibilityLabel={t('tagsField.removeA11y', { tag })}
            onPress={() => onRemove(tag)}
          />
        ))}
        {(room ? suggestions : []).map((tag) => (
          <Chip
            key={tag}
            size="filter"
            shape="pill"
            label={tag}
            dashed
            onPress={() => commit(tag)}
          />
        ))}
        {room ? (
          <Chip
            size="filter"
            shape="pill"
            label={t('tagsField.add')}
            active={open}
            onPress={() => setOpen(!open)}
          />
        ) : null}
      </ChipRow>
      {open && room ? (
        <View style={styles.add}>
          <View style={styles.input}>
            <Input
              variant="filled"
              accessibilityLabel={t('tagsField.placeholder')}
              placeholder={t('tagsField.placeholder')}
              value={text}
              onChangeText={setText}
              autoFocus
              maxLength={40}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => commit(text)}
            />
          </View>
          <Button
            label={t('tagsField.confirm')}
            disabled={!text.trim()}
            onPress={() => commit(text)}
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  add: {
    marginTop: theme.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  input: { flex: 1, minWidth: 0 },
}));
