type CachedAuthImage = {
    /** Local URL of the cached copy, or undefined when there is none or it isn't found yet */
    cachedUri: string | undefined;

    /** Whether the cache lookup is still running */
    isChecking: boolean;
};

type UseCachedAuthImage = (uri: string | undefined, isEnabled: boolean) => CachedAuthImage;

export type {CachedAuthImage, UseCachedAuthImage};
