export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface InlineSelectProps<T extends string> {
  /** What is being chosen ("Тип цены"): the accessibility label and the menu title. */
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
}
