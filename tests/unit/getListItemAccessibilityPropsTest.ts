import type {ListItem} from '@components/SelectionList/ListItem/types';
import canLabelRowWithoutRole from '@components/SelectionList/utils/canLabelRowWithoutRole';
import getListItemAccessibilityProps from '@components/SelectionList/utils/getListItemAccessibilityProps';

import {getBrowser, isMobile} from '@libs/Browser';

import CONST from '@src/CONST';

jest.mock('@libs/Browser', () => ({
    getBrowser: jest.fn(),
    isMobile: jest.fn(),
}));

jest.mock('@components/SelectionList/utils/canLabelRowWithoutRole', () => jest.fn(() => true));

const mockGetBrowser = jest.mocked(getBrowser);
const mockIsMobile = jest.mocked(isMobile);
const mockCanLabelRowWithoutRole = jest.mocked(canLabelRowWithoutRole);

const item: ListItem = {text: 'Concierge', alternateText: 'concierge@expensify.com', keyForList: 'concierge'};

describe('getListItemAccessibilityProps', () => {
    beforeEach(() => {
        mockGetBrowser.mockReturnValue(CONST.BROWSER.CHROME);
        mockIsMobile.mockReturnValue(false);
        mockCanLabelRowWithoutRole.mockReturnValue(true);
    });

    describe('role resolution', () => {
        it.each([
            ['single-select row defaults to option', {role: CONST.ROLE.BUTTON}, CONST.ROLE.OPTION],
            ['navigational row (shouldUseOptionRole=false) keeps its role', {role: CONST.ROLE.BUTTON, shouldUseOptionRole: false}, CONST.ROLE.BUTTON],
            ['multi-select row keeps its role', {role: CONST.ROLE.BUTTON, canSelectMultiple: true}, CONST.ROLE.BUTTON],
            ['checkbox row keeps checkbox', {role: CONST.ROLE.CHECKBOX}, CONST.ROLE.CHECKBOX],
            ['radio row keeps radio', {role: CONST.ROLE.RADIO}, CONST.ROLE.RADIO],
        ])('%s', (_name, params, expectedRole) => {
            expect(getListItemAccessibilityProps({item, ...params}).role).toBe(expectedRole);
        });

        it('gives no role and no tab stop to a navigational row that does nothing on press', () => {
            // Given a navigational row that is not interactive and sets no tab index, like a read-only split participant on the expense confirmation
            const inertItem: ListItem = {...item, isInteractive: false};

            // When its accessibility props are computed
            const {role, tabIndex} = getListItemAccessibilityProps({item: inertItem, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false});

            // Then it is not announced as a button that does nothing when activated, and Tab skips it, since web would otherwise focus it
            expect(role).toBeUndefined();
            expect(tabIndex).toBe(-1);
        });
    });

    describe('accessibility state', () => {
        it('exposes aria-selected for selectable options', () => {
            expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, isSelected: true}).accessibilityState).toEqual({selected: true});
            expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, isSelected: false}).accessibilityState).toEqual({selected: false});
        });

        it.each([
            ['a button', {}],
            ['an inert row', {item: {...item, isInteractive: false}}],
        ])('does not expose an unselected state on %s, since web allows aria-selected only on an option', (_name, params) => {
            // Given a row that is not an option and is not selected, like the recipient row on the expense confirmation
            // When its accessibility props are computed
            const {accessibilityState} = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false, isSelected: false, ...params});

            // Then it carries no selected state, so web renders no aria-selected on it
            expect(accessibilityState).toBeUndefined();
        });

        it.each([
            ['a button in a multi-select list', {role: CONST.ROLE.BUTTON, canSelectMultiple: true}],
            ['a Search report group in a list that does not use the option role', {role: CONST.ROLE.GROUP, canSelectMultiple: true, shouldUseOptionRole: false}],
        ])('reports the unselected state on %s, since Android announces a deselection only on an explicit selected: false', (_name, params) => {
            // Given a multi-select row that is not an option and has just been deselected, like a card in the Search card filter
            // When its accessibility props are computed
            const {accessibilityState} = getListItemAccessibilityProps({item, isSelected: false, ...params});

            // Then it still reports selected: false, so TalkBack announces "unselected" on the focused row
            expect(accessibilityState).toEqual({selected: false});
        });

        it('keeps the selected state on a selected row that is not an option', () => {
            // Given a selected row whose list does not use the option role, so the row stays a button
            // When its accessibility props are computed
            const {accessibilityState} = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false, isSelected: true});

            // Then it still reports selected, which iOS announces with the selected trait
            expect(accessibilityState).toEqual({selected: true});
        });

        it.each([[CONST.ROLE.CHECKBOX], [CONST.ROLE.RADIO]])('exposes checked (selection) and selected (focus) for %s rows', (role) => {
            expect(getListItemAccessibilityProps({item, role, isSelected: true, isFocused: false}).accessibilityState).toEqual({checked: true, selected: false});
            expect(getListItemAccessibilityProps({item, role, isSelected: false, isFocused: true}).accessibilityState).toEqual({checked: false, selected: true});
        });
    });

    describe('accessibility label', () => {
        it('prefers the explicit label over the item-derived one', () => {
            const {accessibleAndAccessibilityLabel} = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, accessibilityLabel: 'Custom label'});
            expect(accessibleAndAccessibilityLabel).toEqual({accessible: undefined, accessibilityLabel: 'Custom label'});
        });

        it('derives the label from the item when no explicit label is given', () => {
            const {accessibleAndAccessibilityLabel} = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON});
            expect(accessibleAndAccessibilityLabel).toEqual({accessible: undefined, accessibilityLabel: 'Concierge, concierge@expensify.com'});
        });

        it('does not label a row without a role on web', () => {
            // Given web, where ARIA doesn't allow a name on an element with no role, and a read-only split participant
            mockCanLabelRowWithoutRole.mockReturnValue(false);
            const inertItem: ListItem = {...item, isInteractive: false};

            // When its accessibility props are computed
            const {role, accessibleAndAccessibilityLabel} = getListItemAccessibilityProps({item: inertItem, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false});

            // Then the row has an empty label, so screen readers read its text instead
            expect(role).toBeUndefined();
            expect(accessibleAndAccessibilityLabel.accessibilityLabel).toBe('');
        });

        it('keeps the label on a row without a role on native', () => {
            // Given native, where screen readers read the label of any accessible element, and a read-only split participant
            mockCanLabelRowWithoutRole.mockReturnValue(true);
            const inertItem: ListItem = {...item, isInteractive: false};

            // When its accessibility props are computed
            const {accessibleAndAccessibilityLabel} = getListItemAccessibilityProps({item: inertItem, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false});

            // Then the row keeps its label
            expect(accessibleAndAccessibilityLabel.accessibilityLabel).toBe('Concierge, concierge@expensify.com');
        });

        it('keeps the label on a row with a role on web', () => {
            // Given web and an interactive row in a list whose rows are not choices, like the editable recipient row
            mockCanLabelRowWithoutRole.mockReturnValue(false);

            // When its accessibility props are computed
            const {role, accessibleAndAccessibilityLabel} = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false});

            // Then the row is a button and keeps its name
            expect(role).toBe(CONST.ROLE.BUTTON);
            expect(accessibleAndAccessibilityLabel.accessibilityLabel).toBe('Concierge, concierge@expensify.com');
        });
    });

    describe('accessible=false', () => {
        it('hides the row from assistive tech and removes it from the tab order', () => {
            const result = getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, accessible: false, tabIndex: 0});
            expect(result.role).toBe(CONST.ROLE.PRESENTATION);
            expect(result.tabIndex).toBe(-1);
            expect(result.accessibleAndAccessibilityLabel).toEqual({accessible: false});
        });
    });

    describe('aria-current', () => {
        it.each([
            ['set for a selected option on desktop Chrome', {isSelected: true}, CONST.BROWSER.CHROME, false, true],
            ['not set when unselected', {isSelected: false}, CONST.BROWSER.CHROME, false, undefined],
            ['not set on mobile Chrome', {isSelected: true}, CONST.BROWSER.CHROME, true, undefined],
            ['not set on other browsers', {isSelected: true}, CONST.BROWSER.SAFARI, false, undefined],
            ['not set for checkable roles', {isSelected: true, role: CONST.ROLE.CHECKBOX}, CONST.BROWSER.CHROME, false, undefined],
        ])('%s', (_name, params, browser, mobile, expected) => {
            mockGetBrowser.mockReturnValue(browser);
            mockIsMobile.mockReturnValue(mobile);
            expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, ...params}).ariaCurrent).toBe(expected);
        });
    });

    it('passes the tab index through for accessible rows', () => {
        expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, tabIndex: 0}).tabIndex).toBe(0);
        expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, tabIndex: -1}).tabIndex).toBe(-1);
    });
});
