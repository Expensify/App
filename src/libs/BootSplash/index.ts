import Log from '@libs/Log';

import BootSplashModule from '@expensify/react-native-bootsplash';

function hide(): Promise<void> {
    Log.info('[BootSplash] hiding splash screen', false);

    return BootSplashModule.hide();
}

export default {hide};
