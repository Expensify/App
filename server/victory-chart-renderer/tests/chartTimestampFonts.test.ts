/** Checks actual bundled glyphs rather than mocked font coverage for localized chart timestamps. */
import {expect, test} from 'bun:test';

import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const require = createRequire(import.meta.url);

test('bundled CJK font covers Japanese and Simplified Chinese timestamp characters', async () => {
    // Given the supplemental font bundled for chart rendering on every platform
    const canvasKit = await CanvasKitInit({locateFile: () => require.resolve('canvaskit-wasm/bin/full/canvaskit.wasm')});
    const fontData = new Uint8Array(readFileSync(resolve(import.meta.dir, '../../../assets/fonts/NotoSansSC-Timestamps.ttf')));
    const typeface = canvasKit.Typeface.MakeFreeTypeFaceFromData(fontData.buffer);
    expect(!!typeface).toBe(true);

    // When the localized label and date/time characters are looked up in the real font
    const characters = [...'年月日時点截至上午下'];
    const missing = characters.filter((character) => !typeface?.getGlyphIDs(character).some((glyph) => glyph !== 0));

    // Then none of them use the missing-glyph box
    expect(missing).toEqual([]);
    typeface?.delete();
});
