/** Verifies when a chat picked in the search router opens: right after the popover is gone for an existing chat on wide web, before the router closes everywhere else. */
import {act, render, screen} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SearchRouter from '@components/Search/SearchRouter/SearchRouter';
import {SearchRouterContextProvider, useSearchRouterActions} from '@components/Search/SearchRouter/SearchRouterContext';
import type * as SearchRouterModalModule from '@components/Search/SearchRouter/SearchRouterModal';
import type * as ToggleSearchModule from '@components/Search/SearchRouter/toggleSearch';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import type {OptionData} from '@libs/ReportUtils';

import {areAllModalsHidden} from '@userActions/Modal';
import type * as ReportActionsModule from '@userActions/Report';
import {navigateToAndOpenReport} from '@userActions/Report';

import ComposeProviders from '@src/components/ComposeProviders';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type * as NativeNavigation from '@react-navigation/native';
import type {ReactNode} from 'react';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockOnListItemPress: ((item: OptionData) => void) | undefined;

jest.mock('@components/Search/DeferredSearchAutocompleteList', () => ({
    __esModule: true,
    default: ({onListItemPress}: {onListItemPress: (item: OptionData) => void}) => {
        mockOnListItemPress = onListItemPress;
        return null;
    },
}));

// Jest resolves the native files by default, where the router is a page instead of a modal.
jest.mock('@components/Search/SearchRouter/toggleSearch', () => jest.requireActual<typeof ToggleSearchModule>('@components/Search/SearchRouter/toggleSearch/index.tsx'));
const {default: SearchRouterModal} = jest.requireActual<typeof SearchRouterModalModule>('@components/Search/SearchRouter/SearchRouterModal/index.tsx');

jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});
jest.mock('@components/ScreenWrapper/ScreenWrapperContainer', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@src/libs/Log');
jest.mock('@src/libs/API', () => ({write: jest.fn(), makeRequestWithSideEffects: jest.fn(), read: jest.fn()}));
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportActionsModule>('@userActions/Report'),
    navigateToAndOpenReport: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    isTopmostRouteModalScreen: jest.fn(() => false),
    getTopmostReportId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isDisplayedInModal: jest.fn(() => false),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));
jest.mock('@src/hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: () => ({contextualReportID: undefined, isSearchRouterScreen: false}),
}));
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useFocusEffect: jest.fn(),
        useIsFocused: () => true,
        useRoute: () => ({}),
        usePreventRemove: jest.fn(),
        useNavigation: () => ({navigate: jest.fn(), addListener: () => jest.fn()}),
        useNavigationState: () => ({routes: []}),
    };
});

const REPORT_ID = '55';
const REPORT_ROUTE = ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID);
const PROVIDERS = [OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider];

let searchRouterActions: ReturnType<typeof useSearchRouterActions> | undefined;

function CaptureSearchRouterActions() {
    const actions = useSearchRouterActions();
    useEffect(() => {
        searchRouterActions = actions;
    }, [actions]);
    return null;
}

function pickReport() {
    act(() => mockOnListItemPress?.(createMock<OptionData>({reportID: REPORT_ID, keyForList: REPORT_ID, text: 'Picked chat'})));
}

/** Opens the web router and returns the modal state seen by each navigation. */
async function openSearchRouterModal(shouldUseNarrowLayout: boolean) {
    jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout, isSmallScreenWidth: shouldUseNarrowLayout}));
    const wereModalsHiddenOnNavigate: boolean[] = [];
    jest.mocked(Navigation.navigate).mockImplementation(() => {
        wereModalsHiddenOnNavigate.push(areAllModalsHidden());
    });
    render(
        <ComposeProviders components={PROVIDERS}>
            <SearchRouterContextProvider>
                <CaptureSearchRouterActions />
                <SearchRouterModal />
            </SearchRouterContextProvider>
        </ComposeProviders>,
    );
    act(() => searchRouterActions?.openSearchRouter());
    await waitForBatchedUpdatesWithAct();
    expect(screen.getByTestId('SearchRouter')).toBeOnTheScreen();
    expect(areAllModalsHidden()).toBe(false);
    return wereModalsHiddenOnNavigate;
}

describe('SearchRouter opening a picked chat', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        mockOnListItemPress = undefined;
        searchRouterActions = undefined;
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'search-router@example.com'});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('opens the chat after the popover is hidden on wide web, so the composer can take focus on mount', async () => {
        // Given the search popover is open on a wide layout
        const wereModalsHiddenOnNavigate = await openSearchRouterModal(false);

        // When the user picks a chat
        pickReport();

        // Then the popover is gone in the same step and the chat opens once, at a moment when no modal is open anymore
        expect(screen.queryByTestId('SearchRouter')).toBeNull();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(REPORT_ROUTE);
        expect(wereModalsHiddenOnNavigate).toEqual([true]);
    });

    it('opens the chat with a person who has none before the popover closes on wide web', async () => {
        // Given the search popover is open on a wide layout
        await openSearchRouterModal(false);
        const statesOnOpen: Array<{isRouterOnScreen: boolean; wereModalsHidden: boolean}> = [];
        jest.mocked(navigateToAndOpenReport).mockImplementation(() => {
            statesOnOpen.push({isRouterOnScreen: !!screen.queryByTestId('SearchRouter'), wereModalsHidden: areAllModalsHidden()});
        });

        // When the user picks a person without a chat. That chat opens on a timer, so closing the popover first would hand the cursor back to the old chat
        act(() => mockOnListItemPress?.(createMock<OptionData>({login: 'new-person@example.com', keyForList: 'new-person@example.com', text: 'New person'})));
        await waitForBatchedUpdatesWithAct();

        // Then the chat is opened once while the popover is still open, as on narrow layouts, and the popover closes after that
        expect(statesOnOpen).toEqual([{isRouterOnScreen: true, wereModalsHidden: false}]);
        expect(screen.queryByTestId('SearchRouter')).toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens the chat before the router slides out on narrow web', async () => {
        // Given the full screen router is open on a narrow layout
        const wereModalsHiddenOnNavigate = await openSearchRouterModal(true);

        // When the user picks a chat
        pickReport();
        await waitForBatchedUpdatesWithAct();

        // Then the chat opens once, without waiting for the router to go away
        expect(screen.queryByTestId('SearchRouter')).toBeNull();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(REPORT_ROUTE);
        expect(wereModalsHiddenOnNavigate).toEqual([false]);
    });

    it('can be opened again after a pick on wide web', async () => {
        // Given a chat was picked, which took the popover out of the page
        await openSearchRouterModal(false);
        pickReport();
        expect(screen.queryByTestId('SearchRouter')).toBeNull();

        // When the user opens the search router again and closes it without a pick
        act(() => searchRouterActions?.openSearchRouter());
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('SearchRouter')).toBeOnTheScreen();
        act(() => searchRouterActions?.closeSearchRouter());
        await waitForBatchedUpdatesWithAct();

        // Then it closes, and the chat picked before does not open a second time
        expect(screen.queryByTestId('SearchRouter')).toBeNull();
        expect(areAllModalsHidden()).toBe(true);
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('opens the chat before closing when the router is a page, as on native', async () => {
        // Given the router is rendered without the web modal around it
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: true, isSmallScreenWidth: true}));
        const calls: string[] = [];
        jest.mocked(Navigation.navigate).mockImplementation(() => {
            calls.push('navigate');
        });
        const onRouterClose = jest.fn<void, [afterClose?: () => void]>(() => {
            calls.push('close');
        });
        render(
            <ComposeProviders components={PROVIDERS}>
                <SearchRouter
                    onRouterClose={onRouterClose}
                    isSearchRouterDisplayed
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user picks a chat
        pickReport();

        // Then the order is unchanged and nothing is left for after the close transition
        expect(calls).toEqual(['navigate', 'close']);
        expect(Navigation.navigate).toHaveBeenCalledWith(REPORT_ROUTE);
        expect(onRouterClose).toHaveBeenCalledWith();
    });
});
