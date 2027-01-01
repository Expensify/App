import useDragAndDrop from '@hooks/useDragAndDrop';
import useThemeStyles from '@hooks/useThemeStyles';

import htmlDivElementRef from '@src/types/utils/htmlDivElementRef';
import type {WebElement} from '@src/types/utils/PlatformTypes';
import viewRef from '@src/types/utils/viewRef';

import type {ComponentRef} from 'react';

import React, {useRef} from 'react';
import {View} from 'react-native';

import type NoDropZoneProps from './types';

function NoDropZone({children}: NoDropZoneProps) {
    const styles = useThemeStyles();
    const noDropZone = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement>>(null);

    useDragAndDrop({
        dropZone: htmlDivElementRef(noDropZone),
        shouldAllowDrop: false,
    });

    return (
        <View
            ref={viewRef(noDropZone)}
            style={[styles.fullScreen]}
        >
            {children}
        </View>
    );
}

export default NoDropZone;
