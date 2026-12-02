import type {AccessibilityActionEvent, AccessibilityActionInfo, AccessibilityState} from 'react-native';

type DuplicateRowSelectionAccessibilityProps = {
    accessibilityState?: AccessibilityState;
    accessibilityActions?: AccessibilityActionInfo[];
    onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
};

type GetDuplicateRowSelectionAccessibilityProps = (shouldShowSelection: boolean, isSelected: boolean, selectLabel: string, onSelect: () => void) => DuplicateRowSelectionAccessibilityProps;

export default GetDuplicateRowSelectionAccessibilityProps;
