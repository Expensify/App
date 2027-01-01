import {PressableWithoutFeedback} from '@components/Pressable';
import type {PressableRef} from '@components/Pressable/GenericPressable/types';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ViewProps} from 'react-native';

import React from 'react';

import ConciergeHistoryIcon from './ConciergeHistoryIcon';

type ConciergeHistoryButtonProps = {
    /** Opens the list of Concierge conversations */
    onPress: () => void;

    /** Lets a wrapping tooltip measure the button */
    ref?: PressableRef;

    /** An educational tooltip adds this to its child, and shows once the child has a layout */
    onLayout?: ViewProps['onLayout'];
};

/** The history button in a Concierge header, which opens the list of Concierge conversations */
function ConciergeHistoryButton({onPress, ref, onLayout}: ConciergeHistoryButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <PressableWithoutFeedback
            ref={ref}
            onPress={onPress}
            onLayout={onLayout}
            style={[styles.touchableButtonImage]}
            role={CONST.ROLE.BUTTON}
            accessibilityLabel={translate('common.concierge.viewChatHistory')}
            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.CONCIERGE_HISTORY_BUTTON}
        >
            <ConciergeHistoryIcon />
        </PressableWithoutFeedback>
    );
}

export default ConciergeHistoryButton;
