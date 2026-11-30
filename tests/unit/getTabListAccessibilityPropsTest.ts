import getTabListAccessibilityProps from '@libs/Accessibility/getTabListAccessibilityProps';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

jest.mock('@libs/getPlatform');

describe('getTabListAccessibilityProps', () => {
    it('uses the tabbar role on iOS, since VoiceOver reads tab positions only inside a container with the tab bar trait', () => {
        // Given the app runs on iOS
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);

        // When a row of tabs asks for its role
        const props = getTabListAccessibilityProps();

        // Then it gets the tabbar role, and no ARIA role that would override it
        expect(props).toEqual({accessibilityRole: 'tabbar'});
    });

    it.each([CONST.PLATFORM.ANDROID, CONST.PLATFORM.WEB, CONST.PLATFORM.MOBILE_WEB])('keeps the tablist role on %s, since tabbar is not an ARIA role', (platform) => {
        // Given the app runs on a platform that reads the ARIA tablist role
        jest.mocked(getPlatform).mockReturnValue(platform);

        // When a row of tabs asks for its role
        const props = getTabListAccessibilityProps();

        // Then it keeps the tablist role
        expect(props).toEqual({role: CONST.ROLE.TABLIST});
    });
});
