/**
 * One choice of a few, as a card of radio rows ("Точная / Примерная / …"). The rows are
 * plain list items with a round selection mark in front.
 */
import { GroupedCard, type GroupedCardVariant } from '@/shared/ui/GroupedCard';
import { ListItem, type ListItemSize } from '@/shared/ui/ListItem';
import { SelectionMark } from '@/shared/ui/SelectionMark';

export interface RadioCardProps<T extends string> {
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
  variant?: GroupedCardVariant;
  size?: ListItemSize;
}

export function RadioCard<T extends string>({
  options,
  value,
  label,
  onChange,
  variant = 'menu',
  size = 'menu',
}: RadioCardProps<T>) {
  return (
    <GroupedCard variant={variant}>
      {options.map((option) => (
        <ListItem
          key={option}
          size={size}
          inset={false}
          title={label(option)}
          left={<SelectionMark checked={value === option} shape="circle" />}
          showChevron={false}
          accessibilityLabel={label(option)}
          onPress={() => onChange(option)}
        />
      ))}
    </GroupedCard>
  );
}
