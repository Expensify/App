import type IsInlineAmountEditingSupported from './types';

// On Android the report list is inverted by rotating it and each of its rows. When a text input in a row takes focus or
// moves its caret, Android scrolls it into view from its position as if its row were not rotated. The amount sits near
// the top of the tall expense row, so that position is far off and the input scrolls out of view as the user types.
// The amount keeps the row that opens its page instead.
const isInlineAmountEditingSupported: IsInlineAmountEditingSupported = false;

export default isInlineAmountEditingSupported;
