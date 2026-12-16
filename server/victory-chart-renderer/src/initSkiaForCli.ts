import {JsiSkApi} from 'react-native-skia/lib/module/skia/web';
import {LoadSkiaWeb} from 'react-native-skia/lib/module/web/LoadSkiaWeb';

import canvaskitInitOptions from './canvaskit';

async function initSkiaForCli(): Promise<void> {
    await LoadSkiaWeb(canvaskitInitOptions);

    globalThis.SkiaApi = JsiSkApi(globalThis.CanvasKit);
}

export default initSkiaForCli;
