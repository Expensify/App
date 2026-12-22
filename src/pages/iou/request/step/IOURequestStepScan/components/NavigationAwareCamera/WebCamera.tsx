import useThemeStyles from '@hooks/useThemeStyles';

import {useIsFocused} from '@react-navigation/native';
import React, {useState} from 'react';
import {View} from 'react-native';
import Webcam from 'react-webcam';

import type {NavigationAwareCameraProps} from './types';

// Wraps a camera that will only be active when the tab is focused or as soon as it starts to become focused.
function WebCamera({itemRef, ref, ...props}: NavigationAwareCameraProps) {
    const [isInitialized, setIsInitialized] = useState(false);
    const shouldShowCamera = useIsFocused();
    const styles = useThemeStyles();

    if (!shouldShowCamera) {
        return null;
    }

    return (
        // Hide the camera during initialization to prevent random failures on some iOS versions.
        <View style={isInitialized ? [styles.dFlex, styles.flex1] : styles.dNone}>
            <Webcam
                {...props}
                onUserMedia={() => setIsInitialized(true)}
                ref={ref}
            />
        </View>
    );
}

export default WebCamera;
