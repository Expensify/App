import type {ListItem} from '@components/SelectionList/ListItem/types';
import getListItemAccessibilityProps from '@components/SelectionList/utils/getListItemAccessibilityProps';

import {getBrowser, isMobile} from '@libs/Browser';

import CONST from '@src/CONST';

jest.mock('@libs/Browser', () => ({
    getBrowser: jest.fn(),
    isMobile: jest.fn(),
}));

const mockGetBrowser = jest.mocked(getBrowser);
const mockIsMobile = jest.mocked(isMobile);

const item: ListItem = {text: 'Concierge', alternateText: 'concierge@expensify.com', keyForList: 'concierge'};

describe('getListItemAccessibilityProps', () => {
    beforeEach(() => {
        mockGetBrowser.mockReturnValue(CONST.BROWSER.CHROME);
        mockIsMobile.mockReturnValue(false);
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

        it('gives no role to a navigational row that does nothing on press', () => {
            // Given a navigational row that is not interactive, like a split participant on the expense confirmation
            const inertItem: ListItem = {...item, isInteractive: false};

            // When its accessibility props are computed
            const {role} = getListItemAccessibilityProps({item: inertItem, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false});

            // Then it is not announced as a button that does nothing when activated
            expect(role).toBeUndefined();
        });
    });

    describe('accessibility state', () => {
        it.each([true, false])('omits selection semantics for navigational rows when isSelected=%s', (isSelected) => {
            // Given editable and inert confirmation rows, neither of which selects a value
            for (const isInteractive of [true, false]) {
                // When their accessibility props are computed on desktop Chrome
                const result = getListItemAccessibilityProps({item: {...item, isInteractive}, role: CONST.ROLE.BUTTON, shouldUseOptionRole: false, isSelected});

                // Then only the editable row is a button, with no selection announcement on either row
                expect(result.role).toBe(isInteractive ? CONST.ROLE.BUTTON : undefined);
                expect(result.accessibilityState).toBeUndefined();
                expect(result.ariaCurrent).toBeUndefined();
            }
        });

        it('preserves selection state for multi-select groups that opt out of option roles', () => {
            // Given a search result group that exposes bulk selection independently of option roles
            // When its selected state is computed
            const result = getListItemAccessibilityProps({item, role: CONST.ROLE.GROUP, canSelectMultiple: true, shouldUseOptionRole: false, isSelected: true});

            // Then its existing group and selection semantics are preserved
            expect(result.role).toBe(CONST.ROLE.GROUP);
            expect(result.accessibilityState).toEqual({selected: true});
            expect(result.ariaCurrent).toBe(true);
        });

        it.each([CONST.ROLE.CHECKBOX, CONST.ROLE.RADIO])('preserves checked state for %s even when option roles are disabled', (role) => {
            // Given a checkable row that explicitly opts out of option roles
            // When it is selected but not focused
            const result = getListItemAccessibilityProps({item, role, shouldUseOptionRole: false, isSelected: true, isFocused: false});

            // Then selection remains expressed as checked rather than aria-current
            expect(result.accessibilityState).toEqual({checked: true, selected: false});
            expect(result.ariaCurrent).toBeUndefined();
        });

        it('exposes aria-selected for selectable options', () => {
            expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, isSelected: true}).accessibilityState).toEqual({selected: true});
            expect(getListItemAccessibilityProps({item, role: CONST.ROLE.BUTTON, isSelected: false}).accessibilityState).toEqual({selected: false});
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
