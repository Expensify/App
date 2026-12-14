import type GetDuplicateRowSelectionAccessibilityProps from './types';

const SELECT_ACTION_NAME = 'select';

/** On native the row is one accessible element that hides the radio inside it, so the row carries the selected state and offers a select action. */
const getDuplicateRowSelectionAccessibilityProps: GetDuplicateRowSelectionAccessibilityProps = (shouldShowSelection, isSelected, selectLabel, onSelect) => {
    if (!shouldShowSelection) {
        return {};
    }
    return {
        accessibilityState: {selected: isSelected},
        accessibilityActions: [{name: SELECT_ACTION_NAME, label: selectLabel}],
        onAccessibilityAction: (event) => {
            if (event.nativeEvent.actionName !== SELECT_ACTION_NAME) {
                return;
            }
            onSelect();
        },
    };
};

export default getDuplicateRowSelectionAccessibilityProps;
