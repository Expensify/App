import {FLAT_NAV_SECTION_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import getMoreMenuItemIconName from '@libs/Navigation/MoreMenu/getMoreMenuItemIconName';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

describe('getMoreMenuItemIconName', () => {
    it.each([
        {itemID: MORE_MENU.ITEM.INSIGHTS, iconName: 'PieChart'},
        {itemID: MORE_MENU.ITEM.WORKSPACES, iconName: 'Buildings'},
    ])('gives the $itemID entry the icon of its page', ({itemID, iconName}) => {
        // Given an entry that opens a page, which has no flat nav section to take an icon from
        // When its icon is read
        const result = getMoreMenuItemIconName(itemID);

        // Then it is the icon the entry has in the More menu
        expect(result).toBe(iconName);
    });

    it.each(MORE_MENU.SECTION_ITEMS)('gives the %s entry the icon of its flat nav section', (itemID) => {
        // Given an entry that opens a flat nav section
        // When its icon is read
        const result = getMoreMenuItemIconName(itemID);

        // Then it is the icon of that section, so the entry and the row of the wide layout look the same
        expect(result).toBe(FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.id === itemID)?.iconName);
        expect(result).toBeDefined();
    });
});
