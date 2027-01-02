import {render, screen} from '@testing-library/react-native';

import MoreMenuItemIcon from '@components/Navigation/MoreMenu/MoreMenuItemIcon';

import {getTabIcon} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

import NAVIGATORS from '@src/NAVIGATORS';

import React from 'react';

jest.mock('@components/FloatingButtonGlass', () => ({
    __esModule: true,
    default: () => null,
    isFloatingButtonGlassAvailable: true,
}));

const ICON_TEST_ID = 'MoreMenuItemIcon';
const DOT_COLOR = '#ff0000';
const ROW_COLOR = '#000000';
const ICON_COLOR = '#ffffff';
const CUTOUT_ICON_URI = 'data:image/png;base64,cutout';

function renderIcon(indicatorColor?: string) {
    render(
        <MoreMenuItemIcon
            itemID={MORE_MENU.ITEM.WORKSPACES}
            src={() => null}
            fill={ICON_COLOR}
            indicatorColor={indicatorColor}
            backgroundColor={ROW_COLOR}
            testID={ICON_TEST_ID}
        />,
    );
}

describe('MoreMenuItemIcon', () => {
    beforeEach(() => {
        jest.mocked(getTabIcon).mockReset();
    });

    it('cuts the dot out of the icon on the glass card, as the native bar does', () => {
        // Given the glass card, whose rows have no single color a ring around the dot could take
        jest.mocked(getTabIcon).mockReturnValue({type: 'image', source: {uri: CUTOUT_ICON_URI}, tinted: false});

        // When the Workspaces row draws its icon with a dot
        renderIcon(DOT_COLOR);

        // Then the icon is drawn with the dot cut out of it, from the glyph the native bar draws for Workspaces
        expect(getTabIcon).toHaveBeenCalledWith(expect.anything(), expect.anything(), {name: NAVIGATORS.WORKSPACE_NAVIGATOR, color: ICON_COLOR, dotColor: DOT_COLOR});
        expect(screen.getByTestId(ICON_TEST_ID).props.source).toEqual({uri: CUTOUT_ICON_URI});
    });

    it('rings the dot in the row color when the cutout icon cannot be drawn', () => {
        // Given a cutout icon that could not be drawn
        jest.mocked(getTabIcon).mockReturnValue(undefined);

        // When the Workspaces row draws its icon with a dot
        renderIcon(DOT_COLOR);

        // Then the dot still shows, ringed in the row color so the ring reads as a gap in the icon
        expect(screen.getByTestId(ICON_TEST_ID)).toHaveStyle({backgroundColor: DOT_COLOR, borderColor: ROW_COLOR});
    });

    it('draws a row without a dot from its own icon', () => {
        // Given a row with nothing that needs the user's attention
        // When it draws its icon
        renderIcon();

        // Then there is no dot to cut out, so nothing is rasterized
        expect(getTabIcon).not.toHaveBeenCalled();
        expect(screen.queryByTestId(ICON_TEST_ID)).not.toBeOnTheScreen();
    });
});
