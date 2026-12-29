import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';

import React from 'react';

import type {FloatingCameraButtonProps} from './BaseFloatingCameraButton';

import BaseFloatingCameraButton from './BaseFloatingCameraButton';

function FloatingCameraButton({style, buttonStyle}: FloatingCameraButtonProps) {
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Camera']);

    return (
        <BaseFloatingCameraButton
            icon={expensifyIcons.Camera}
            style={style}
            buttonStyle={buttonStyle}
        />
    );
}

export default FloatingCameraButton;
