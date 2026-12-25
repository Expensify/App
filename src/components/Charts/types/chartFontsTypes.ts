import type {SkTypeface, SkTypefaceFontProvider} from 'react-native-skia';

import type {ChartDefaultTypeface} from './chartSkiaTypefaceTypes';

type ChartFontsValue = {
    typefaces: ChartDefaultTypeface;
    fontManager: SkTypefaceFontProvider | null;
    /** SkText needs the loaded faces directly: font-manager lookups are unsupported on web. */
    fallbackTypefaces?: Array<SkTypeface | null>;
};

export default ChartFontsValue;
