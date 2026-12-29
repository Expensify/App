import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {OverlayEdgeBand, OverlayPositionValue, OverlayStylesParams} from '@styles/index';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import {useCardAnimation} from '@react-navigation/stack';
import React from 'react';
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';

type BaseOverlayProps = {
    /** Callback to close the modal */
    onPress?: () => void;

    /** Override the progress from useCardAnimation. Necessary for the secondary overlay */
    progress?: OverlayStylesParams;

    /** Overlay position from the left edge of the container */
    positionLeftValue?: OverlayPositionValue;

    /** Overlay position from the right edge of the container */
    positionRightValue?: OverlayPositionValue;

    /** Peak opacity the overlay fades to, defaults to variables.overlayOpacity */
    maxOpacity?: number;

    /** Confines the overlay to a strip along the container's top or bottom edge. Covers the full height when omitted */
    edgeBand?: OverlayEdgeBand;

    /** Stays positioned and pressable, just paints nothing. */
    transparent?: boolean;
};

const defaultPositionLeftValue = -2 * variables.sideBarWidth;

// The default value of positionLeftValue is equal to -2 * variables.sideBarWidth, because we need to stretch the overlay to cover the sidebar and the translate animation distance.
function BaseOverlay({
    onPress,
    progress,
    positionLeftValue = defaultPositionLeftValue,
    positionRightValue = 0,
    edgeBand,
    maxOpacity = variables.overlayOpacity,
    transparent = false,
}: BaseOverlayProps) {
    const styles = useThemeStyles();
    const {current} = useCardAnimation();
    const {translate} = useLocalize();

    return (
        <Animated.View
            id="BaseOverlay"
            aria-hidden
            style={[
                styles.pFixed,
                !transparent && styles.overlayBackground,
                styles.overlayStyles({progress: progress ?? current.progress, positionLeftValue, positionRightValue, edgeBand, maxOpacity}),
            ]}
        >
            <PressableWithoutFeedback
                sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_OVERLAY.CLOSE}
                style={[styles.flex1, styles.boxShadowNone, styles.cursorAuto]}
                onPress={onPress}
                accessibilityLabel={translate('common.close')}
                role={CONST.ROLE.BUTTON}
                id={CONST.OVERLAY_BUTTON_NATIVE_ID}
                tabIndex={-1}
            />
        </Animated.View>
    );
}

export type {BaseOverlayProps};
export default BaseOverlay;
