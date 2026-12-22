// Shows a picture of an element that is already on screen, taken with a view snapshot.
import React, {useEffect, useState} from 'react';
import {Image} from 'react-native';
import {captureRef, releaseCapture} from 'react-native-view-shot';

import type AnchorCopyProps from './types';

function AnchorCopy({anchor, width, height, onReady}: AnchorCopyProps) {
    const [uri, setUri] = useState<string>();

    useEffect(() => {
        if (!anchor) {
            return;
        }
        let isCancelled = false;
        let capturedURI: string | undefined;
        captureRef(anchor, {format: 'png', result: 'tmpfile'})
            .then((result) => {
                if (isCancelled) {
                    releaseCapture(result);
                    return;
                }
                capturedURI = result;
                // ViewShot returns bare paths on iOS, and Image needs a file URL.
                setUri(result.startsWith('file://') ? result : `file://${result}`);
            })
            .catch(() => {});

        return () => {
            isCancelled = true;
            if (capturedURI) {
                releaseCapture(capturedURI);
            }
        };
    }, [anchor]);

    if (!uri) {
        return null;
    }

    return (
        <Image
            source={{uri}}
            style={{width, height}}
            onLoad={onReady}
            // A picture of the app's own screen already has the colors the screen has.
            accessibilityIgnoresInvertColors
        />
    );
}

export default AnchorCopy;
