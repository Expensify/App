import ScreenWrapperOfflineIndicators from '@components/ScreenWrapper/ScreenWrapperOfflineIndicators';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useFollowKeyboardAfterBlur from '@hooks/useFollowKeyboardAfterBlur';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentRef} from 'react';

import {useIsFocused} from '@react-navigation/native';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import {KeyboardAvoidingView} from 'react-native-keyboard-controller';

import type {ReportKeyboardAvoidingViewProps, ReportScreenWrapperProps} from './types';

const reportScreenWrapperProps: ReportScreenWrapperProps = {shouldEnableKeyboardAvoidingView: false, shouldShowOfflineIndicator: false};

function ReportKeyboardAvoidingView({reportID, children}: ReportKeyboardAvoidingViewProps) {
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const isFollowingKeyboardAfterBlur = useFollowKeyboardAfterBlur(isFocused);
    const isFinancialReportOrExpenseThread = useIsFinancialReportOrExpenseThread(reportID);
    const {shouldShowWelcome} = useConciergeAskState(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);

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
                    shouldMobileOfflineIndicatorStickToBottom={false}
                    addBottomSafeAreaPadding={false}
                />
            </KeyboardAvoidingView>
        </View>
    );
}

export default ReportKeyboardAvoidingView;
export {reportScreenWrapperProps};
