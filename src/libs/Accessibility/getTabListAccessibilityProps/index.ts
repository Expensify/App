import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import type {ViewProps} from 'react-native';

/** The role of a row of tabs. VoiceOver reads the tab role and position of each item only inside a container with the tab bar trait, which React Native sets for the tabbar role alone. Web and Android read the tablist role. */
function getTabListAccessibilityProps(): Pick<ViewProps, 'role' | 'accessibilityRole'> {
    if (getPlatform() === CONST.PLATFORM.IOS) {
        return {accessibilityRole: 'tabbar'};
    }
    return {role: CONST.ROLE.TABLIST};
}

export default getTabListAccessibilityProps;
