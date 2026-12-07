/**
 * iOS: the current choice as a short tinted word with ⌃⌄, for a section header
 * ("Стоимость · Фиксированная ⌃⌄"). A tap opens the system menu (SwiftUI Picker, menu
 * style) with a check by the chosen option.
 */
import { Host, Picker, Text as SwiftText } from '@expo/ui/swift-ui';
import { labelsHidden, pickerStyle, tag, tint } from '@expo/ui/swift-ui/modifiers';
import { useUnistyles } from 'react-native-unistyles';
import { useThemeStore } from '@/shared/theme/theme.store';
import type { InlineSelectProps } from './types';

export function InlineSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: InlineSelectProps<T>) {
  const { theme } = useUnistyles();
  // The menu follows the system unless told otherwise; the app's theme can differ from it.
  const mode = useThemeStore((state) => state.mode);
  return (
    <Host matchContents colorScheme={mode === 'auto' ? undefined : mode}>
      <Picker
        label={label}
        selection={value}
        onSelectionChange={(next: T) => onChange(next)}
        modifiers={[pickerStyle('menu'), labelsHidden(), tint(theme.colors.content.primary)]}>
        {options.map((option) => (
          <SwiftText key={option.value} modifiers={[tag(option.value)]}>
            {option.label}
          </SwiftText>
        ))}
      </Picker>
    </Host>
  );
}
