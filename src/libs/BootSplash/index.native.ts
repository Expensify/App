import Log from '@libs/Log';
import NativeModules from '@libs/NativeModules';

const BootSplash = NativeModules.BootSplash;

function hide(): Promise<void> {
    Log.info('[BootSplash] hiding splash screen', false);

    return BootSplash.hide();
}

export default {hide};
