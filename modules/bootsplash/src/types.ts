import type {HostInstance} from 'react-native';

type BootSplashModule = {
    /**
     * Plays the exit animation and resolves once the splash is gone.
     * When a view is passed, native waits until it is on screen, so hide() can be called in the commit that mounts the view.
     */
    hide: (viewToWaitFor?: HostInstance | null) => Promise<void>;
};

export default BootSplashModule;
