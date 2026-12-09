import Log from '@libs/Log';

import NativeBootSplash from '@expensify/react-native-bootsplash';

function hide(): Promise<void> {
    Log.info('[BootSplash] hiding splash screen', false);

    return NativeBootSplash.hide();
}

export default {hide};
