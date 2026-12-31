import {act, fireEvent, screen} from '@testing-library/react-native';

import InitialSettingsPage from '@pages/settings/InitialSettingsPage';

import type * as ScreensModule from '@src/SCREENS';

import type * as ReactNavigation from '@react-navigation/native';
import type {PropsWithChildren} from 'react';
import type {PressableProps, TextProps} from 'react-native';

import React from 'react';
import {measureRenders} from 'reassure';

const mockPreferences = jest.fn();
const mockSecurity = jest.fn();
const mockOtherAction = jest.fn();
const mockRowCommit = jest.fn();
const mockTransitionEnds: Array<() => void> = [];
const mockAccountDetails = {accountID: 1, displayName: ''};

jest.mock('@components/AccountSwitcher', () => () => null);
jest.mock('@components/AccountSwitcherButton', () => () => null);
jest.mock('@components/AccountSwitcherSkeletonView', () => () => null);
jest.mock('@components/Navigation/DebugTabViewPlaceholder', () => () => null);
jest.mock('@components/Navigation/TopBarWithLoadingBar', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: PropsWithChildren) =>
            children,
);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => mockAccountDetails);
jest.mock('@hooks/useHasTabBeenShown', () => () => false);
jest.mock('@hooks/useOnyx', () => () => [undefined, {status: 'loaded'}]);
jest.mock('@libs/Navigation/helpers/useIsSidebarRouteActive', () => () => true);
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({showContextMenu: jest.fn()}));
jest.mock('@userActions/Wallet', () => ({openInitialSettingsPage: jest.fn()}));

jest.unmock('@hooks/useSingleExecution');

jest.mock('@react-navigation/native', () => {
    const {default: screens} = jest.requireActual<typeof ScreensModule>('@src/SCREENS');
    const accountRoute = {name: screens.SETTINGS.ROOT, key: 'account'};
    const state = {index: 0, routes: [accountRoute]};
    const navigation = {};
    return {
        ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
        useRoute: () => accountRoute,
        useNavigation: () => navigation,
        useNavigationState: (selector: (navigationState: unknown) => unknown) => selector(state),
    };
});

jest.mock('@libs/Navigation/runAfterPredictedTransition', () => ({
    __esModule: true,
    default: (callback: () => void) => {
        mockTransitionEnds.push(callback);
        return {cancel: jest.fn()};
    },
}));

jest.mock('@pages/settings/useInitialSettingsPageMenuData', () => {
    const {default: screens} = jest.requireActual<typeof ScreensModule>('@src/SCREENS');
    return () => ({
        accountMenuItemsData: {
            sectionTranslationKey: 'initialSettingsPage.account',
            items: [
                {title: 'Preferences', screenName: screens.SETTINGS.PREFERENCES.ROOT, action: mockPreferences},
                {title: 'Security', screenName: screens.SETTINGS.SECURITY, action: mockSecurity},
            ],
        },
        generalMenuItemsData: {
            sectionTranslationKey: 'common.general',
            items: Array.from({length: 10}, (_, index) => ({title: `Setting ${index + 1}`, action: mockOtherAction})),
        },
    });
});

jest.mock('@components/MenuItem', () => {
    const {useLayoutEffect} = jest.requireActual<typeof React>('react');
    const {Pressable, Text} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>; Text: React.ComponentType<TextProps>}>('react-native');
    function MockMenuItem({title, onPress, disabled}: {title: string; onPress: () => void; disabled?: boolean}) {
        useLayoutEffect(() => {
            mockRowCommit(title);
        });
        return (
            <Pressable
                accessibilityLabel={title}
                disabled={disabled}
                onPress={onPress}
            >
                <Text>{title}</Text>
            </Pressable>
        );
    }
    return MockMenuItem;
});

test('[InitialSettingsPage] native navigation lock updates', async () => {
    const scenario = async () => {
        // Given the Account menu is mounted and navigation focus has not changed.
        const preferences = screen.getByLabelText('Preferences');
        const security = screen.getByLabelText('Security');
        mockPreferences.mockClear();
        mockSecurity.mockClear();
        mockRowCommit.mockClear();

        // When a row is tapped, a second row is tapped during the transition, then the transition ends.
        // eslint-disable-next-line testing-library/no-unnecessary-act -- batch both taps before any lock-state render
        await act(async () => {
            fireEvent.press(preferences);
            fireEvent.press(security);
        });
        await act(async () => {
            expect(mockTransitionEnds).toHaveLength(1);
            mockTransitionEnds.shift()?.();
        });

        // Then only the first action runs, and Reassure measures the isolated lock/unlock commits.
        expect(mockPreferences).toHaveBeenCalledTimes(1);
        expect(mockSecurity).not.toHaveBeenCalled();
    };
    await measureRenders(<InitialSettingsPage />, {scenario});
    process.stdout.write(`MenuItem commits after mount in the final sample: ${mockRowCommit.mock.calls.length}\n`);
});
