declare global {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface Navigator {
        userLanguage: string;

        /** User-Agent Client Hints, only available in Chromium-based browsers */
        userAgentData?: {
            getHighEntropyValues?: (hints: string[]) => Promise<{platformVersion?: string}>;
        };

        /** Tells the system how the page's audio mixes with other apps, only available in Safari */
        audioSession?: {
            type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
        };
    }
}

export {};
