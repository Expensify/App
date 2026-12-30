import type {AddFullScreenChangeListener, IsVideoFullScreen} from './types';

const isVideoFullScreen: IsVideoFullScreen = ({videoView}) => {
    if (document.fullscreenElement) {
        return true;
    }

    const videoElement = videoView?.nativeRef?.current;
    if (videoElement instanceof HTMLVideoElement) {
        return Reflect.get(videoElement, 'webkitDisplayingFullscreen') === true;
    }
    return false;
};

const addFullScreenChangeListener: AddFullScreenChangeListener = (listener) => {
    document.addEventListener('fullscreenchange', listener);
    document.addEventListener('webkitfullscreenchange', listener);

    return () => {
        document.removeEventListener('fullscreenchange', listener);
        document.removeEventListener('webkitfullscreenchange', listener);
    };
};

export {addFullScreenChangeListener, isVideoFullScreen};
