/**
 * The pressable around an expense in an open group. The Search list's arrow keys stop on it, and it shows the focused
 * background while it has the list's focus.
 */
import {PressableWithFeedback} from '@components/Pressable';
import type {PressableWithFeedbackProps} from '@components/Pressable/PressableWithFeedback';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import useSearchListFocusTarget from './useSearchListFocusTarget';

// Omit flattens the pressable's accessible/label union, so the required accessibilityLabel is added back here.
type ExpandedTransactionPressableProps = Omit<PressableWithFeedbackProps, 'ref' | 'onFocus' | 'style' | 'accessible' | 'accessibilityLabel' | 'sentryLabel'> & {
    accessibilityLabel: string;

    /** The key of the list's focus stop for the expense */
    keyForList: string;

    /** What Enter does while it has focus */
    activate?: () => void;

    /** Whether the expense is selected, which only picks the background color while it has focus */
    isSelected: boolean;

    /**
     * Whether the expense looks disabled, which only picks the background color while it has focus.
     * Pressing is still controlled by `disabled`.
     */
    isDisabled: boolean;

    /** Set by OfflineWithFeedback around the row, to strike through a pending delete */
    style?: StyleProp<ViewStyle>;
};

function ExpandedTransactionPressable({keyForList, activate, isSelected, isDisabled, style, ...pressableProps}: ExpandedTransactionPressableProps) {
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {ref, isFocused, onFocus} = useSearchListFocusTarget({keyForList, activate});

    return (
        <PressableWithFeedback
            {...pressableProps}
            ref={ref}
            onFocus={onFocus}
            sentryLabel={CONST.SENTRY_LABEL.SEARCH.EXPANDED_TRANSACTION_ROW}
            style={[style, isFocused && StyleUtils.getItemBackgroundColorStyle(isSelected, isFocused, isDisabled, theme.activeComponentBG, theme.hoverComponentBG)]}
        />
    );
}

export default ExpandedTransactionPressable;
