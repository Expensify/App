import type React from 'react';

/** Props for the range input inside a resize handle. Shared code types its props with it, so it lives outside the web-only `useKeyboardResize`. */
type KeyboardResizeInputProps = Pick<
    React.ComponentPropsWithoutRef<'input'>,
    'type' | 'role' | 'min' | 'max' | 'step' | 'value' | 'tabIndex' | 'aria-valuetext' | 'style' | 'onKeyDown' | 'onKeyUp' | 'onChange' | 'onFocus' | 'onBlur'
>;

export default KeyboardResizeInputProps;
