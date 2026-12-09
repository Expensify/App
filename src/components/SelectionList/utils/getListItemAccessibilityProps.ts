import type {PressableWithFeedbackProps} from '@components/Pressable/PressableWithFeedback';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import {getBrowser, isMobile} from '@libs/Browser';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import getAccessibilityLabel from './getAccessibilityLabel';
import {getItemRole} from './getItemRole';
import {getSelectableState} from './getSelectableState';

type AccessibilityProps = Pick<PressableWithFeedbackProps, 'accessible' | 'role' | 'tabIndex' | 'accessibilityLabel'>;

type CalculatedAccessibilityProps = Pick<PressableWithFeedbackProps, 'role' | 'tabIndex' | 'accessibilityState'> & {
    accessibleAndAccessibilityLabel: Pick<PressableWithFeedbackProps, 'accessible' | 'accessibilityLabel'>;
    ariaCurrent: boolean | undefined;
};

/** Computes the pressable's role, tab index, accessibility state/label and aria-current for a list item row. */
function getListItemAccessibilityProps({
    role,
    tabIndex,
    accessible,
    accessibilityLabel,
    item,
    isFocused,
    canSelectMultiple,
    shouldUseOptionRole,
    isSelected,
}: AccessibilityProps & {
    item: ListItem;
    isFocused?: boolean;
    canSelectMultiple?: boolean;
    shouldUseOptionRole?: boolean;
    isSelected?: boolean;
}) {
    // For single-select lists, use role="option" with aria-selected so screen readers announce "selected"/"not selected".
    // For multi-select (checkbox/radio), keep existing role and state. Navigational lists (shouldUseOptionRole === false)
    // opt out so the row keeps its button role instead of becoming an option with no listbox container.
    const isSelectableOption = shouldUseOptionRole !== false && !canSelectMultiple && role !== CONST.ROLE.CHECKBOX && role !== CONST.ROLE.RADIO;
    // A navigational row that does nothing on press gets no role and no tab stop, the same way MenuItem treats a non-interactive item
    const isInertNavigationalRow = shouldUseOptionRole === false && item.isInteractive === false;
    const effectiveRole = isInertNavigationalRow ? undefined : getItemRole(role, isSelectableOption);

    // Multi-select rows are choices even when their list does not use the option role, like Search report rows
    const isChoice = shouldUseOptionRole !== false || !!canSelectMultiple;

    const isCheckableRole = effectiveRole === CONST.ROLE.CHECKBOX || effectiveRole === CONST.ROLE.RADIO;
    let accessibilityState: PressableWithFeedbackProps['accessibilityState'] = isCheckableRole ? {checked: !!isSelected, selected: !!isFocused} : getSelectableState(!!isSelected);
    // Web allows aria-selected only on an option, so a row that isn't a choice drops only the unselected state. A selected one keeps selected: true so iOS keeps the selected trait
    if (!isCheckableRole && !isChoice && !isSelected) {
        accessibilityState = undefined;
    }
    const ariaCurrent = !isCheckableRole && isSelected && getBrowser() === CONST.BROWSER.CHROME && !isMobile() ? true : undefined;

    if (accessible === false) {
        return {
            role: CONST.ROLE.PRESENTATION,
            tabIndex: -1,
            accessibilityState,
            // Keep the item text as the label on native so the row stays discoverable by
            // native UI tests while remaining non-focusable for screen readers. On web an
            // aria-label overrides the presentation role and would announce the row twice
            // (alongside its action button), so the label is native-only.
            accessibleAndAccessibilityLabel: {
                accessible: false,
                accessibilityLabel: getPlatform() === CONST.PLATFORM.ANDROID || getPlatform() === CONST.PLATFORM.IOS ? getAccessibilityLabel(item) : undefined,
            },
            ariaCurrent,
        } satisfies CalculatedAccessibilityProps;
    }

    return {
        role: effectiveRole,
        tabIndex: isInertNavigationalRow ? -1 : tabIndex,
        accessibilityState,
        accessibleAndAccessibilityLabel: {accessible: undefined, accessibilityLabel: accessibilityLabel ?? getAccessibilityLabel(item)},
        ariaCurrent,
    } satisfies CalculatedAccessibilityProps;
}

export default getListItemAccessibilityProps;
