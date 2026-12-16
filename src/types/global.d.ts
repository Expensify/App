declare module '*.png' {
    import type {ImageRequireSource, ImageURISource} from 'react-native';

    const value: ImageURISource | ImageRequireSource;
    export default value;
}

// Used as a receipt path, not an image source: the bundler gives a URL string on web and a module id on native.
declare module '@assets/images/receipt-generic.png' {
    const value: string | number;
    export default value;
}

declare module '*.jpg' {
    import type {ImageRequireSource, ImageURISource} from 'react-native';

    const value: ImageURISource | ImageRequireSource;
    export default value;
}

declare module '*.mp3' {
    // Metro resolves assets to numeric registry IDs. Web bundlers resolve them to URL strings.
    const value: number | string;
    export default value;
}

declare module '*.svg' {
    import type React from 'react';
    import type {SvgProps} from 'react-native-svg';

    const content: React.FC<SvgProps>;
    export default content;
}

declare module '*.lottie' {
    import type {LottieViewProps} from 'lottie-react-native';

    const value: LottieViewProps['source'];
    export default value;
}

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
interface Window {
    setSupportToken: (token: string, email: string, accountID: number) => void;
}

// Allows to add generic type in require
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
interface NodeRequire {
    // eslint-disable-next-line @typescript-eslint/prefer-function-type, @typescript-eslint/no-explicit-any
    <T = any>(id: string): T;
}

// Standalone declarations so these globals are also accessible without `global.` prefix
// eslint-disable-next-line no-var, no-underscore-dangle, @typescript-eslint/naming-convention
declare var __moduleInitTimes: Record<number | string, number> | undefined;
// eslint-disable-next-line no-var, no-underscore-dangle, @typescript-eslint/naming-convention
declare var __moduleNames: Record<number, string> | undefined;

// Define ArrayBuffer.transfer as its a relatively new API and not yet present in all environments
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
interface ArrayBuffer {
    // Might be defined in browsers, in RN hermes it's not implemented yet
    transfer?: (length: number) => ArrayBuffer;
}
