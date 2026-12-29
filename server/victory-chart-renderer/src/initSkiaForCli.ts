import {JsiSkApi} from 'react-native-skia/lib/module/skia/web';
import {LoadSkiaWeb} from 'react-native-skia/lib/module/web/LoadSkiaWeb';

import canvaskitInitOptions from './canvaskit';

async function initSkiaForCli(): Promise<void> {
    await LoadSkiaWeb(canvaskitInitOptions);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- CLI bootstrap types the globalThis Skia boundary from JsiSkApi's input and return types to wire LoadSkiaWeb's CanvasKit into SkiaApi before the chart renderer loads
    const globalScope = globalThis as unknown as {CanvasKit: Parameters<typeof JsiSkApi>[0]; SkiaApi: ReturnType<typeof JsiSkApi>};
    globalScope.SkiaApi = JsiSkApi(globalScope.CanvasKit);
}

export default initSkiaForCli;
