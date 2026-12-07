import type {PressableWithFeedbackProps} from '@components/Pressable/PressableWithFeedback';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import {getBrowser, isMobile} from '@libs/Browser';

import CONST from '@src/CONST';

import getAccessibilityLabel from './getAccessibilityLabel';
import {getItemRole} from './getItemRole';
import {getSelectableState} from './getSelectableState';

type AccessibilityProps = Pick<PressableWithFeedbackProps, 'accessible' | 'role' | 'tabIndex' | 'accessibilityLabel'>;

type CalculatedAccessibilityProps = Pick<PressableWithFeedbackProps, 'role' | 'tabIndex' | 'accessibilityState'> & {
    accessibleAndAccessibilityLabel: Pick<PressableWithFeedbackProps, 'accessible' | 'accessibilityLabel'>;
    ariaCurrent: boolean | undefined;
};

type RowAccessibilityStateParams = {
    role: PressableWithFeedbackProps['role'];
    isSelected: boolean;
    isFocused: boolean;
    isChoice: boolean;
};

function getRowAccessibilityState({role, isSelected, isFocused, isChoice}: RowAccessibilityStateParams): PressableWithFeedbackProps['accessibilityState'] {
    if (role === CONST.ROLE.CHECKBOX || role === CONST.ROLE.RADIO) {
        return {checked: isSelected, selected: isFocused};
    }

    // Android announces a deselection only on an explicit selected: false, and web allows aria-selected only on an option, so only a choice reports it unselected
    if (!isChoice && !isSelected) {
        return undefined;
    }

    return getSelectableState(isSelected);
}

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
    const accessibilityState = getRowAccessibilityState({role: effectiveRole, isSelected: !!isSelected, isFocused: !!isFocused, isChoice});
    const ariaCurrent = !isCheckableRole && isSelected && getBrowser() === CONST.BROWSER.CHROME && !isMobile() ? true : undefined;

    if (accessible === false) {
        return {
            role: CONST.ROLE.PRESENTATION,
            tabIndex: -1,
            accessibilityState,
            accessibleAndAccessibilityLabel: {accessible: false},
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
