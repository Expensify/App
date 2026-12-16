/** The wrapper both Insights controls layouts render, which the dashboard export captures as the controls. */
import type {InsightsCaptureRef} from '@pages/Insights/exportInsightsDashboard/types';

import viewRef from '@src/types/utils/viewRef';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type InsightsCaptureControlsViewProps = {
    /** The element the exported image captures as the controls */
    captureRef?: InsightsCaptureRef;

    /** Layout of the controls, which differs between the two navigation layouts */
    style: StyleProp<ViewStyle>;

    children: ReactNode;
};

function InsightsCaptureControlsView({captureRef, style, children}: InsightsCaptureControlsViewProps) {
    return (
        <View
            ref={captureRef ? viewRef(captureRef) : undefined}
            collapsable={false}
            testID="InsightsCaptureControls"
            style={style}
        >
            {children}
        </View>
    );
}

export default InsightsCaptureControlsView;
