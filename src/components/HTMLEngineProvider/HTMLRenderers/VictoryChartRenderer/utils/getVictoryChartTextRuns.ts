/** Keeps brand-font text intact while drawing unsupported glyphs with the bundled chart fallback fonts. */
import typefaceCanRenderText from '@components/Charts/utils/typefaceCanRenderText';

import type {SkFont, SkTypeface} from 'react-native-skia';

import createVictoryChartFont from './createVictoryChartFont';

type VictoryChartTextRun = {
    text: string;
    font: SkFont | null;
    width: number;
    offset: number;
};

function getVictoryChartTextRuns(text: string, typeface: SkTypeface | null, fontSize: number | undefined, fallbackTypefaces: Array<SkTypeface | null> = []): VictoryChartTextRun[] {
    if (!typeface || !fontSize) {
        return [{text, font: null, width: 0, offset: 0}];
    }

    const runs: Array<{text: string; typeface: SkTypeface}> = [];
    for (const character of text) {
        let characterTypeface = typeface;
        if (!typefaceCanRenderText(typeface, character)) {
            characterTypeface = fallbackTypefaces.find((fallback) => fallback && typefaceCanRenderText(fallback, character)) ?? typeface;
        }

        const previous = runs.at(-1);
        if (previous?.typeface === characterTypeface) {
            previous.text += character;
        } else {
            runs.push({text: character, typeface: characterTypeface});
        }
    }

    if (runs.length === 0) {
        runs.push({text, typeface});
    }

    let offset = 0;
    return runs.map((run) => {
        const font = createVictoryChartFont(run.typeface, fontSize);
        const width = font.getGlyphWidths(font.getGlyphIDs(run.text)).reduce((total, glyphWidth) => total + glyphWidth, 0);
        const result = {text: run.text, font, width, offset};
        offset += width;
        return result;
    });
}

export default getVictoryChartTextRuns;
