import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {GestureResponderEvent} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import Icon from './Icon';
import PressableWithFeedback from './Pressable/PressableWithFeedback';

type PrevNextButtonsProps = {
    isPrevButtonDisabled?: boolean;
    isNextButtonDisabled?: boolean;

    /** Moves a user to the next item */
    onNext: (event?: GestureResponderEvent | KeyboardEvent) => void;

    /** Moves a user to the previous item */
    onPrevious: (event?: GestureResponderEvent | KeyboardEvent) => void;

    /** Screen reader label for the previous button, naming the item it moves to */
    previousAccessibilityLabel?: string;

    /** Screen reader label for the next button, naming the item it moves to */
    nextAccessibilityLabel?: string;
};

function PrevNextButtons({isPrevButtonDisabled, isNextButtonDisabled, onNext, onPrevious, previousAccessibilityLabel, nextAccessibilityLabel}: PrevNextButtonsProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight', 'BackArrow']);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();

    return (
        <View style={styles.flexRow}>
            <PressableWithFeedback
                accessible
                accessibilityRole={CONST.ROLE.BUTTON}
                accessibilityLabel={previousAccessibilityLabel ?? translate('common.previous')}
                disabled={isPrevButtonDisabled}
                style={[styles.h7, styles.mr1, styles.alignItemsCenter, styles.justifyContentCenter]}
                onPress={onPrevious}
                sentryLabel={CONST.SENTRY_LABEL.PREV_NEXT_BUTTONS.PREV_BUTTON}
            >
                <View style={[styles.reportActionContextMenuMiniButton, {backgroundColor: theme.borderLighter}, isPrevButtonDisabled && styles.buttonOpacityDisabled]}>
                    <Icon
                        src={icons.BackArrow}
                        width={variables.iconSizeExtraSmall}
                        height={variables.iconSizeExtraSmall}
                        fill={theme.icon}
                    />
                </View>
            </PressableWithFeedback>
            <PressableWithFeedback
                accessible
                accessibilityRole={CONST.ROLE.BUTTON}
                accessibilityLabel={nextAccessibilityLabel ?? translate('common.next')}
                disabled={isNextButtonDisabled}
                style={[styles.h7, styles.alignItemsCenter, styles.justifyContentCenter]}
                onPress={onNext}
                sentryLabel={CONST.SENTRY_LABEL.PREV_NEXT_BUTTONS.NEXT_BUTTON}
            >
                <View style={[styles.reportActionContextMenuMiniButton, {backgroundColor: theme.borderLighter}, isNextButtonDisabled && styles.buttonOpacityDisabled]}>
                    <Icon
                        src={icons.ArrowRight}
                        fill={theme.icon}
                        width={variables.iconSizeExtraSmall}
                        height={variables.iconSizeExtraSmall}
                    />
                </View>
            </PressableWithFeedback>
        </View>
    );
}

export default PrevNextButtons;
