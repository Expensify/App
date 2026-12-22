type BootSplashModule = {
    /** Plays the exit animation and resolves once the splash is gone. */
    hide: () => Promise<void>;
};

export default BootSplashModule;
