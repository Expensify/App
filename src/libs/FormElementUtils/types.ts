/** A textarea or any input but a range input, a checkbox included. */
type IsTextFieldElement = (target: unknown) => boolean;

/** A text field or a contenteditable element. */
type IsTextEntryElement = (target: EventTarget | null | undefined) => boolean;

export type {IsTextEntryElement, IsTextFieldElement};
