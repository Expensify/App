import type {FullScreenLoadingIndicatorIconSize} from '@components/FullscreenLoadingIndicator';

import type CONST from '@src/CONST';

import type {ImagePrefetchOptions, ImageSource} from 'expo-image';
import type {ImageProps as RNImageProps, ImageRequireSource, ImageStyle, ImageURISource, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

type ExpoImageSource = ImageSource | number | ImageSource[];

/** The style expo-image accepts: an image style plus the text styles it uses for SF Symbols on iOS */
type ExpoImageStyle = ImageStyle & Pick<TextStyle, 'fontWeight' | 'color' | 'fontSize'>;

type ImageObjectPosition = ValueOf<typeof CONST.IMAGE_OBJECT_POSITION>;

type ImageOnLoadEvent = {
    nativeEvent: {
        width: number;
        height: number;
    };
};

type BaseImageProps = {
    /** The static asset or URI source of the image */
    source: ExpoImageSource | Omit<ImageURISource, 'cache'> | ImageRequireSource | undefined;

    /** Local URL of a cached copy to show instead of loading `source`. Only set on web. */
    cachedUri?: string;

    /** Event for when the image is fully loaded and returns the natural dimensions of the image */
    onLoad?: (event: ImageOnLoadEvent) => void;

    /** Called when the image starts to load. */
    onLoadStart?: () => void;

    /** Called when the image is drawn on screen, which on iOS can be a few frames after onLoad for a large image */
    onDisplay?: () => void;

    style?: StyleProp<ExpoImageStyle>;
    cachePolicy?: ImagePrefetchOptions['cachePolicy'];

    /** Priorities for completing loads. If more than one load is queued at a time,
     *  the load with the higher priority will be started first.
     *  Maps to SDWebImageHighPriority (iOS) and Glide.Priority.IMMEDIATE (Android). */
    priority?: ValueOf<typeof CONST.IMAGE_LOADING_PRIORITY> | null;

    /** Identity of the picture, so an attachment can keep its last frame while its source changes from local to remote.
     *  Defaults to a key derived from the source. */
    recyclingKey?: string;

    /** Whether the image keeps its colors when the device's Smart Invert setting inverts the screen. iOS only. */
    accessibilityIgnoresInvertColors?: boolean;
};

type ImageOwnProps = BaseImageProps & {
    /** By default, when the image width is greater than its height, its aspectRatio is set to 1. If you want the aspectRatio to be calculated instead of set to 1 in these cases, set the value of this prop to true  */
    shouldCalculateAspectRatioForWideImage?: boolean;

    /** Should an auth token be included in the image request */
    isAuthTokenRequired?: boolean;

    /** How should the image fit within its container */
    resizeMode?: RNImageProps['resizeMode'];

    loadingIconSize?: FullScreenLoadingIndicatorIconSize;
    loadingIndicatorStyles?: StyleProp<ViewStyle>;

    /** Event for when the image begins loading */
    onLoadStart?: () => void;

    /** Event for when the image finishes loading */
    onLoadEnd?: () => void;

    onError?: () => void;

    /** Download progress. Not emitted on web, nor natively when the response has no Content-Length. */
    onProgress?: (event: {loaded: number; total: number}) => void;

    objectPosition?: ImageObjectPosition;

    /**
     *  Called when the image should wait for a valid session to reload
     *  At the moment this function is called, the image is not in cache anymore
     *  cf https://github.com/Expensify/App/issues/51888
     */
    waitForSession?: () => void;

    /** If you want to calculate the image height dynamically instead of using aspectRatio, pass the width in this property */
    imageWidthToCalculateHeight?: number;
};

type ImageProps = ImageOwnProps;

export type {BaseImageProps, ExpoImageStyle, ImageProps, ImageOnLoadEvent, ImageObjectPosition};
