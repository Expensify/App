import type {VideoView} from 'expo-video';

type IsVideoFullScreenParams = {
    videoView: VideoView | null;

    /** The fullscreen state the app tracks, which native relies on */
    isFullScreen: boolean;
};

/** Whether a video is in fullscreen right now. The browser is asked directly, because the user can leave fullscreen without the app knowing. */
type IsVideoFullScreen = (params: IsVideoFullScreenParams) => boolean;

/**
 * Calls the listener when the browser enters or leaves fullscreen. Never calls it on native.
 * @returns a function that removes the listener
 */
type AddFullScreenChangeListener = (listener: () => void) => () => void;

export type {AddFullScreenChangeListener, IsVideoFullScreen};
