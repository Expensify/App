/**
 * The background a `ListItemPressable` Search row shows, for parts that cover the row and must match it. Repeats the pressable's
 * rules, since its state reaches children only through `ListItemContext`. `useListItemBackdropColor` is for sidebar rows.
 */
import {useListItemContext, useListItemHovered} from '@components/SelectionList/ListItemContext';

import useStyleUtils from '@hooks/useStyleUtils';

import type {ColorValue} from 'react-native';

function useSearchListItemBackgroundColor(isSelected: boolean, isDisabled: boolean): ColorValue {
    const StyleUtils = useStyleUtils();
    const isPointerHovered = useListItemHovered();
    const {isFocusVisible, isInteractive} = useListItemContext();

    // The same states `ListItemPressable` paints its hover background for.
    const isActive = !isDisabled && ((isPointerHovered && isInteractive) || isFocusVisible);
    // As in `ListItemPressable`, a selected row with keyboard focus shows its hover background unless the pointer is on it.
    const isSelectedShown = isSelected && (isPointerHovered || !isFocusVisible || isDisabled);

    return StyleUtils.getSearchRowStateBackgroundColor(isSelectedShown, isActive, isDisabled);
}

export default useSearchListItemBackgroundColor;
