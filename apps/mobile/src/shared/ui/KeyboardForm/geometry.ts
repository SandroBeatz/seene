/**
 * Keyboard geometry for forms, in window coordinates (points, y grows down).
 * Worklets: they run on the UI thread inside animated styles too.
 */

/**
 * How much of the keyboard lies over a view whose bottom edge is at `viewBottom`.
 *
 * A form on a full screen reaches the window bottom: the whole keyboard covers it. A
 * form in a sheet with a detent below the top is lifted by the system together with the
 * sheet (iOS sheets, react-native-screens on Android, @gorhom): the keyboard covers
 * little or nothing of it. An unknown bottom (< 0) counts as the window bottom.
 */
export function keyboardCover(
  viewBottom: number,
  windowHeight: number,
  keyboardHeight: number,
): number {
  'worklet';
  if (keyboardHeight <= 0) return 0;
  if (viewBottom < 0) return keyboardHeight;
  return Math.min(keyboardHeight, Math.max(0, viewBottom - (windowHeight - keyboardHeight)));
}

/**
 * How far an action footer rises over the keyboard. `slack` is the part of its bottom
 * padding (the home-indicator gap) that may slip behind the keyboard.
 */
export function footerRise(cover: number, slack: number): number {
  'worklet';
  return Math.max(0, cover - Math.max(0, slack));
}

/**
 * The part of the scroll viewport hidden at its bottom: by the risen footer when the
 * form has one (`slack` ≥ 0), else by the keyboard itself.
 */
export function hiddenBelow(cover: number, slack: number): number {
  'worklet';
  return slack >= 0 ? footerRise(cover, slack) : cover;
}

/**
 * How far to scroll (content up) so that a field spanning `top`…`bottom` ends above
 * `visibleBottom`, without pushing its top above `visibleTop`. 0 when it is visible.
 */
export function revealDelta(
  top: number,
  bottom: number,
  visibleTop: number,
  visibleBottom: number,
): number {
  if (bottom <= visibleBottom) return 0;
  return Math.max(0, Math.min(bottom - visibleBottom, top - visibleTop));
}
