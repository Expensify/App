import type UpdateMultilineInputRange from './types';

// A native text input has no `value` or `setSelectionRange`, so there is nothing to update.
const updateMultilineInputRange: UpdateMultilineInputRange = () => {};

export default updateMultilineInputRange;
