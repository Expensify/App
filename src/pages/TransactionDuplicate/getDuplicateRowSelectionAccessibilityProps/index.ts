import type GetDuplicateRowSelectionAccessibilityProps from './types';

/** On web the radio is its own element with its checked state, and ARIA does not allow aria-selected on a button row. */
const getDuplicateRowSelectionAccessibilityProps: GetDuplicateRowSelectionAccessibilityProps = () => ({});

export default getDuplicateRowSelectionAccessibilityProps;
