import ScreenWrapperOfflineIndicators from '@components/ScreenWrapper/ScreenWrapperOfflineIndicators';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useFollowKeyboardAfterBlur from '@hooks/useFollowKeyboardAfterBlur';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentRef} from 'react';

import {useIsFocused} from '@react-navigation/native';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import {KeyboardAvoidingView} from 'react-native-keyboard-controller';

import type ReportKeyboardAvoidingViewProps from './types';

const shouldMoveReportWithKeyboard = true;

function ReportKeyboardAvoidingView({reportID, children}: ReportKeyboardAvoidingViewProps) {
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const isFollowingKeyboardAfterBlur = useFollowKeyboardAfterBlur(isFocused);
    const isFinancialReportOrExpenseThread = useIsFinancialReportOrExpenseThread(reportID);
    const {shouldShowWelcome} = useConciergeAskState(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);

    // Only small screens show the offline indicator below the report, the same as ScreenWrapper
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const stationaryFrameRef = useRef<ComponentRef<typeof View>>(null);
    const [stationaryFrameTop, setStationaryFrameTop] = useState(0);

    const isContentAnchoredToBottom = !isFinancialReportOrExpenseThread && !isComposerFullSize && !shouldShowWelcome;

    return (
        <View
            ref={stationaryFrameRef}
            onLayout={() => stationaryFrameRef.current?.measureInWindow((x, y) => setStationaryFrameTop(y))}
            style={[styles.flex1, styles.overflowHidden]}
        >
            <KeyboardAvoidingView
                style={styles.flex1}
                behavior={isContentAnchoredToBottom ? 'translate-with-padding' : 'padding'}
                enabled={isFocused || isFollowingKeyboardAfterBlur}
                keyboardVerticalOffset={stationaryFrameTop}
            >
                {children}
                <ScreenWrapperOfflineIndicators
                    shouldShowOfflineIndicator={isSmallScreenWidth}
                    shouldMobileOfflineIndicatorStickToBottom={false}
                    addBottomSafeAreaPadding={false}
                />
            </KeyboardAvoidingView>
        </View>
    );
}

export default ReportKeyboardAvoidingView;
export {shouldMoveReportWithKeyboard};
