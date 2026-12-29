import {JsiSkApi} from 'react-native-skia/lib/module/skia/web';
import {LoadSkiaWeb} from 'react-native-skia/lib/module/web/LoadSkiaWeb';

import canvaskitInitOptions from './canvaskit';

async function initSkiaForCli(): Promise<void> {
    await LoadSkiaWeb(canvaskitInitOptions);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The Skia web import and package entry point use separate NodeType declarations, so TypeScript rejects assigning JsiSkApi's result directly to globalThis.SkiaApi.
    const globalScope = globalThis as unknown as {CanvasKit: Parameters<typeof JsiSkApi>[0]; SkiaApi: ReturnType<typeof JsiSkApi>};
    globalScope.SkiaApi = JsiSkApi(globalScope.CanvasKit);
}

export default initSkiaForCli;
