import type {UseCachedAuthImage} from './types';

// Only web keeps protected images in a cache that the app reads itself
const useCachedAuthImage: UseCachedAuthImage = () => ({cachedUri: undefined, isChecking: false});

export default useCachedAuthImage;
