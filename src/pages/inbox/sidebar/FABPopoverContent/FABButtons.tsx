import FloatingActionButton from '@components/FloatingActionButton';
import FloatingReceiptButton from '@components/FloatingReceiptButton';

import useIsCompactLeftNavigationTabBar from '@hooks/useIsCompactLeftNavigationTabBar';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';

import type {RefObject} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import useScanActions from './useScanActions';

type FABButtonsProps = {
    isActive: boolean;
    fabRef: RefObject<HTMLDivElement | null>;
    onPress: () => void;

    /** Styles for the round create button, for a place that draws it at another size */
    fabStyle?: StyleProp<ViewStyle>;
};

function FABButtons({isActive, fabRef, onPress, fabStyle}: FABButtonsProps) {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isCompactLHB = useIsCompactLeftNavigationTabBar();
    const {startScan, startQuickScan} = useScanActions();

    return (
        <>
            {!shouldUseNarrowLayout && !isCompactLHB && (
                <FloatingReceiptButton
                    accessibilityLabel={translate('sidebarScreen.fabScanReceiptExplained')}
                    role={CONST.ROLE.BUTTON}
                    onPress={startQuickScan}
                    sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLOATING_RECEIPT_BUTTON}
                />
            )}
            <FloatingActionButton
                accessibilityLabel={translate('accessibilityHints.openActionsMenu')}
                role={CONST.ROLE.BUTTON}
                isActive={isActive}
                ref={fabRef}
                onPress={onPress}
                onLongPress={startScan}
                buttonStyle={fabStyle}
                sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLOATING_ACTION_BUTTON}
            />
        </>
    );
}

export default FABButtons;
