/** Checks that WalletStatementPage dismisses malformed periods and shows a not-found view for periods the backend cannot serve yet. */
import {render, screen} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

import type * as WalletStatementPageModule from '@pages/wallet/WalletStatementPage';

import React from 'react';

const {default: WalletStatementPage} = jest.requireActual<typeof WalletStatementPageModule>('../../src/pages/wallet/WalletStatementPage.tsx');

jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {dismissModal: jest.fn()}}));

// FullPageNotFoundView renders a probe when it blocks so the test can assert the not-ready state; otherwise it renders its children.
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => ({shouldShow, children}: {shouldShow: boolean; children: React.ReactNode}) => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const {View} = jest.requireActual('react-native') as {View: React.ComponentType<{testID?: string; children?: React.ReactNode}>};
    return shouldShow ? <View testID="not-ready" /> : children;
});

// The page only needs to mount far enough to run its guard, so the remaining children render nothing.
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => () => null);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/Header', () => ({__esModule: true, default: {DownloadButton: () => null}}));
jest.mock('@components/WalletStatementModal', () => () => null);

// CURRENT_DATE drives the "is this period finalized yet" check; frozen to match the fake system time.
jest.mock('@hooks/useOnyx', () => (key: string) => (key === 'currentDate' ? ['2026-11-15', {status: 'loaded'}] : [undefined, {status: 'loaded'}]));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'user@example.com'}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, dateFnsLocale: undefined}));
jest.mock('@hooks/useEnvironment', () => () => ({environment: 'production'}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useThemePreference', () => () => 'light');
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => ({encryptedAuthToken: '', accountID: 1})}));

function renderPage(yearMonth: string | undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const props = {route: {params: {yearMonth}}} as React.ComponentProps<typeof WalletStatementPage>;
    render(<WalletStatementPage {...props} />);
}

describe('WalletStatementPage guard', () => {
    beforeAll(() => {
        // Freeze "now" mid-month so the current period is a stable 202611.
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    });

    afterAll(() => {
        jest.useRealTimers();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('shows a finalized past month', () => {
        // Given a period before the current month, which the backend can serve
        renderPage('202610');

        // Then the page stays open and renders the statement, not the not-ready view
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expect(screen.queryByTestId('not-ready')).toBeNull();
    });

    it('shows the not-ready view for the current month, which has no finalized statement yet', () => {
        // Given the current month, for which the backend returns an empty body
        renderPage('202611');

        // Then the page stays open but shows the not-ready view instead of a blank iframe
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expect(screen.getByTestId('not-ready')).toBeOnTheScreen();
    });

    it('shows the not-ready view for a future month', () => {
        // Given a month that has not happened
        renderPage('202612');

        // Then the page stays open but shows the not-ready view
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expect(screen.getByTestId('not-ready')).toBeOnTheScreen();
    });

    it('dismisses a malformed period', () => {
        // Given a period that is not six digits
        renderPage('20261');

        // Then the page dismisses
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });

    it('dismisses a missing period', () => {
        // Given no period at all
        renderPage(undefined);

        // Then the page dismisses
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });
});
