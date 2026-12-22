import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useFocusWithoutPan from '@hooks/useFocusWithoutPan';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {RefObject} from 'react';

/**
 * Stops iOS Safari from panning the page when the input of a bottom-docked filter popup is focused.
 */
function useFilterPopupFocusWithoutPan(inputRef: RefObject<BaseTextInputRef | null>) {
    // `PopoverWithMeasuredContent` uses `isSmallScreenWidth` to decide whether the popup is bottom-docked. Only the docked sheet follows the keyboard itself.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    useFocusWithoutPan(inputRef, isSmallScreenWidth);
}

export default useFilterPopupFocusWithoutPan;
