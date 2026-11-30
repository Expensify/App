import type GetDuplicateRowSelectionAccessibilityProps from './types';

/** On native the row is one accessible element that hides the radio inside it, so the row carries the selected state and offers a select action. */
const getDuplicateRowSelectionAccessibilityProps: GetDuplicateRowSelectionAccessibilityProps = (shouldShowSelection, isSelected, selectLabel, onSelect) => {
    if (!shouldShowSelection) {
        return {};
    }
    return {
        accessibilityState: {selected: isSelected},
        accessibilityActions: [{name: 'select', label: selectLabel}],
        onAccessibilityAction: (event) => {
            if (event.nativeEvent.actionName !== 'select') {
                return;
            }
            onSelect();
        },
    };
};

export default getDuplicateRowSelectionAccessibilityProps;
