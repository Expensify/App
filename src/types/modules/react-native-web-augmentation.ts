import type {WebStyle} from '@src/types/utils/WebStyle';

/**
 * Adds the DOM props and CSS properties that react-native-web accepts to React Native's types.
 *
 * react-native-web's own global types merge its whole web type surface into React Native's types, widening properties
 * React Native already declares (`display`, `position`, `fontSize`, ...), which the Strict TypeScript API rejects. So
 * tsconfig doesn't load them, and this adds back only the keys the app uses that React Native does not declare at all, with
 * the value types of `WebStyle` and react-native-web's props. Web values for keys React Native does declare go through `toViewStyle` or
 * `toTextStyle` from `@libs/WebOnlyStyleUtils` instead.
 *
 * This is a .ts file and not a .d.ts on purpose: skipLibCheck skips declaration files, which would hide a key that
 * conflicts with React Native's own declaration.
 */
import type {StateCallbackType as WebPressableStateCallbackType} from 'react-native-web/dist/exports/Pressable/index.js';
import type {TextProps as WebTextProps} from 'react-native-web/dist/exports/Text/types.js';
import type {TextInputProps as WebTextInputProps} from 'react-native-web/dist/exports/TextInput/types.js';
import type {ViewProps as WebViewProps} from 'react-native-web/dist/exports/View/types.js';

type WebOnlyStyleKey =
    | 'appearance'
    | 'border'
    | 'colorScheme'
    | 'gridTemplateColumns'
    | 'justifyItems'
    | 'outline'
    | 'overflowAnchor'
    | 'overflowX'
    | 'overflowY'
    | 'overscrollBehavior'
    | 'overscrollBehaviorX'
    | 'scale'
    | 'scrollMarginInline'
    | 'scrollPadding'
    | 'scrollPaddingBottom'
    | 'scrollPaddingTop'
    | 'textDecoration'
    | 'textDecorationSkipInk'
    | 'textOverflow'
    | 'textUnderlineOffset'
    | 'textUnderlinePosition'
    | 'transition'
    | 'visibility'
    | 'WebkitTouchCallout'
    | 'WebkitUserSelect'
    | 'whiteSpace'
    | 'willChange'
    | 'wordBreak';

type WebOnlyViewPropKey =
    | 'aria-controls'
    | 'aria-owns'
    | 'aria-haspopup'
    | 'dataSet'
    | 'href'
    | 'hrefAttrs'
    | 'lang'
    | 'onContextMenu'
    | 'onMouseDown'
    | 'onMouseMove'
    | 'onMouseUp'
    | 'onWheel';

/**
 * React Native declares these on View with its own event types, which conflict with react-native-web's DOM handler
 * types, so they are added to Text only, where React Native doesn't declare them.
 */
type WebEventPropKey = 'onClick' | 'onKeyDown' | 'onMouseEnter' | 'onMouseLeave';

/* eslint-disable @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type -- module augmentation merges into React Native's interfaces, which only an interface declaration can do */
/*
 * The web-only style keys are readonly because the Strict API's TextStyle and ImageStyle inherit them from a readonly
 * ViewStyle, and TypeScript requires a key that an interface inherits twice to be declared identically.
 */
declare module 'react-native' {
    interface ViewStyle extends Readonly<Pick<WebStyle, WebOnlyStyleKey>> {
        /*
         * Text keys the app sets on views, mostly through shared helpers like `textAlignCenter`. React Native ignores
         * them on a view, react-native-web passes them to the view's DOM element. They keep React Native's text value
         * types, so they stay compatible with TextStyle.
         */
        color?: TextStyle['color'];
        fontFamily?: TextStyle['fontFamily'];
        fontSize?: TextStyle['fontSize'];
        lineHeight?: TextStyle['lineHeight'];
        textAlign?: TextStyle['textAlign'];
        textDecorationLine?: TextStyle['textDecorationLine'];
        textDecorationStyle?: TextStyle['textDecorationStyle'];
    }
    interface TextStyle extends Readonly<Pick<WebStyle, WebOnlyStyleKey>> {}
    interface ImageStyle extends Readonly<Pick<WebStyle, WebOnlyStyleKey>> {}

    interface ViewProps extends Pick<WebViewProps, WebOnlyViewPropKey> {}
    interface TextProps extends Pick<WebTextProps, WebOnlyViewPropKey | WebEventPropKey | 'tabIndex'> {}
    interface TextInputProps extends Pick<WebTextInputProps, 'disabled'> {}

    interface PressableStateCallbackType extends Pick<WebPressableStateCallbackType, 'focused' | 'hovered'> {}
}
/* eslint-enable @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type */
