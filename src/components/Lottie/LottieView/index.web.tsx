/**
 * Web renderer for <Lottie>, built on dotLottie directly because lottie-react-native's web view doesn't let us pass the
 * render settings below, which keep the CPU cost of looping animations low on web.
 * See https://github.com/Expensify/App/issues/105079.
 */
import type {DotLottie} from '@lottiefiles/dotlottie-react';

import {DotLottieReact} from '@lottiefiles/dotlottie-react';
import {useEffect, useImperativeHandle, useState} from 'react';
import {Image} from 'react-native';

import type {LottieViewProps} from './types';

// Most of our animations run at 24 fps, so interpolating a frame on every browser repaint (60 or 120 Hz) mostly
// redraws near-identical frames and was the biggest CPU cost on web.
const USE_FRAME_INTERPOLATION = false;

// Rendering at the screen's full pixel density multiplies the canvas size (4x on a 2x display) and its raster cost.
// 1.5 keeps the animations sharp on high density screens while drawing about half the pixels of a 2x canvas.
const MAX_DEVICE_PIXEL_RATIO = 1.5;

// Local assets resolve to a URL string on web (or an asset id the bundler registered), remote ones come as {uri},
// and anything else is the animation JSON itself.
function getDotLottieSource(source: LottieViewProps['source']): {src?: string; data?: string} {
    if (typeof source === 'string') {
        return {src: source};
    }
    if (typeof source === 'number') {
        return {src: Image.resolveAssetSource(source)?.uri};
    }
    if ('uri' in source) {
        return {src: source.uri};
    }
    return {data: JSON.stringify(source)};
}

function LottieView({ref, source, speed, loop, webStyle, autoPlay, onAnimationLoaded, onAnimationFailure}: LottieViewProps) {
    const [dotLottie, setDotLottie] = useState<DotLottie | null>(null);
    // The pixel ratio changes with browser zoom or when the window moves to another display, so it's read on mount
    // rather than once per page load. <Lottie> unmounts the animation when the user leaves the page, so the next visit picks up the new ratio.
    const [devicePixelRatio] = useState(() => Math.min(window.devicePixelRatio, MAX_DEVICE_PIXEL_RATIO));
    // Resizing the bitmap can make intrinsically sized wrappers grow. Only observe wrappers whose layout is independent of the bitmap.
    const renderConfig = {devicePixelRatio, autoResize: webStyle?.contain === 'size'};

    useEffect(() => {
        if (!dotLottie) {
            return;
        }
        const handleLoad = () => onAnimationLoaded?.();
        const handleLoadError = ({error}: {error: Error}) => onAnimationFailure?.(error.message);
        dotLottie.addEventListener('load', handleLoad);
        dotLottie.addEventListener('loadError', handleLoadError);
        return () => {
            dotLottie.removeEventListener('load', handleLoad);
            dotLottie.removeEventListener('loadError', handleLoadError);
        };
    }, [dotLottie, onAnimationLoaded, onAnimationFailure]);

    useImperativeHandle(
        ref,
        () => ({
            play: (startFrame?: number) => {
                if (!dotLottie) {
                    return;
                }
                if (startFrame !== undefined) {
                    dotLottie.setFrame(startFrame);
                }
                dotLottie.play();
            },
            pause: () => dotLottie?.pause(),
        }),
        [dotLottie],
    );

    const {src, data} = getDotLottieSource(source);

    return (
        <DotLottieReact
            dotLottieRefCallback={setDotLottie}
            src={src}
            data={data}
            style={webStyle}
            autoplay={autoPlay}
            speed={speed}
            loop={loop}
            useFrameInterpolation={USE_FRAME_INTERPOLATION}
            renderConfig={renderConfig}
        />
    );
}

export default LottieView;
