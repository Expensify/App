import type React from 'react';

/** Props for the range input inside a resize handle. Kept out of the web-only `useKeyboardResize.web.ts` because `useColumnResize/types.ts`, which native loads, uses it too. */
type KeyboardResizeInputProps = Pick<
    React.ComponentPropsWithoutRef<'input'>,
    'type' | 'role' | 'min' | 'max' | 'step' | 'value' | 'tabIndex' | 'aria-valuetext' | 'style' | 'onKeyDown' | 'onKeyUp' | 'onChange' | 'onFocus' | 'onBlur'
>;

export default KeyboardResizeInputProps;
