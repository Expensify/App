/**
 * Hands web-only styles to React Native's style props. react-native-web renders values such as `display: 'grid'` or
 * `position: 'fixed'`, but React Native's types reject them, and module augmentation can't widen them (see
 * `src/types/utils/WebStyle.ts`). These functions return their argument unchanged and are the one place that asserts a
 * web value to the React Native type, so every web-only value is marked where it is written. Sizes need no such
 * function: React Native types a size as a number or a string, so a CSS expression like `calc(100vh - 120px)` fits.
 */
import type {WebOnlyTextStyle, WebOnlyViewStyle} from '@src/types/utils/WebStyle';

import type {TextStyle, ViewStyle} from 'react-native';

/** Returns the style unchanged, typed as a ViewStyle so react-native-web can render its web-only values */
function toViewStyle(style: WebOnlyViewStyle): ViewStyle {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- react-native-web renders these CSS values, React Native's style types don't declare them
    return style as ViewStyle;
}

/** Returns the style unchanged, typed as a TextStyle so react-native-web can render its web-only values */
function toTextStyle(style: WebOnlyTextStyle): TextStyle {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- react-native-web renders these CSS values, React Native's style types don't declare them
    return style as TextStyle;
}

export {toTextStyle, toViewStyle};
