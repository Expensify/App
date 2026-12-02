/** Checks that WalletStatementPage dismisses itself for periods the backend cannot serve (current/future/malformed). */
import {render} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

import type * as WalletStatementPageModule from '@pages/wallet/WalletStatementPage';

import React from 'react';

const {default: WalletStatementPage} = jest.requireActual<typeof WalletStatementPageModule>('../../src/pages/wallet/WalletStatementPage.tsx');

jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {dismissModal: jest.fn()}}));

// The page only needs to mount far enough to run its dismiss guard, so every child renders nothing.
jest.mock('@components/ScreenWrapper', () => () => null);
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => () => null);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/Header', () => ({__esModule: true, default: {DownloadButton: () => null}}));
jest.mock('@components/WalletStatementModal', () => () => null);

jest.mock('@hooks/useOnyx', () => () => [undefined, {status: 'loaded'}]);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'user@example.com'}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, dateFnsLocale: undefined}));
jest.mock('@hooks/useEnvironment', () => () => ({environment: 'production'}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useThemePreference', () => () => 'light');
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => ({encryptedAuthToken: '', accountID: 1})}));

function renderPage(yearMonth: string | undefined) {
    // The page only reads route.params, so a route-only stub is enough; the double cast keeps TS happy without a full navigation prop.
    const props = {route: {params: {yearMonth}}} as unknown as React.ComponentProps<typeof WalletStatementPage>;
    render(<WalletStatementPage {...props} />);
}

describe('WalletStatementPage dismiss guard', () => {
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

        // Then the page stays open
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('dismisses the current month, which has no finalized statement yet', () => {
        // Given the current month, for which the backend returns an empty body
        renderPage('202611');

        // Then the page dismisses instead of rendering a blank iframe
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });

    it('dismisses a future month', () => {
        // Given a month that has not happened
        renderPage('202612');

        // Then the page dismisses
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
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
