import {cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import useCardFeeds from '@hooks/useCardFeeds';

import Navigation from '@libs/Navigation/Navigation';

import type * as BankConnectionModule from '@pages/workspace/companyCards/BankConnection/index';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Popups opened in the current test only
const mockPopups: Array<{close: jest.Mock}> = [];
const mockOpenBankConnection = jest.fn(() => {
    const popup = {close: jest.fn()};
    mockPopups.push(popup);
    return popup;
});

jest.mock('@pages/workspace/companyCards/BankConnection/openBankConnection', () => ({
    __esModule: true,
    default: mockOpenBankConnection,
}));

jest.mock('@hooks/useCardFeeds', () => ({
    __esModule: true,
    default: jest.fn(),
}));

// New function each render, like a cardFeedErrors recompute, so every render reruns the effect
jest.mock('@hooks/useUpdateFeedBrokenConnection', () => ({
    __esModule: true,
    default: () => ({updateBrokenConnection: () => {}, isFeedConnectionBroken: false}),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('react-native-webview', () => ({WebView: () => null}));

// Jest resolves the folder to index.native.tsx, and the popup logic is web-only
const BankConnection = jest.requireActual<typeof BankConnectionModule>('@pages/workspace/companyCards/BankConnection/index.web.tsx').default;
const BankConnectionNative = jest.requireActual<typeof BankConnectionModule>('@pages/workspace/companyCards/BankConnection/index.native.tsx').default;

const mockUseCardFeeds = jest.mocked(useCardFeeds);
const mockCloseRHPFlow = jest.spyOn(Navigation, 'closeRHPFlow').mockImplementation(() => {});
jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
const FEED = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE}#99999` as const;
const AMEX_FEED = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT} 1001#99999` as const;
const NOW = Math.floor(Date.now() / 1000);
const EXPIRED = NOW - CONST.DATE.SECONDS_PER_DAY;
const VALID = NOW + CONST.DATE.SECONDS_PER_DAY;
const RENEWED = VALID + CONST.DATE.SECONDS_PER_DAY;

function mockFeedExpiration(expiration: number, isLoading = false) {
    mockUseCardFeeds.mockReturnValue([
        {[FEED]: {feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE, accountList: ['card'], credentials: '', expiration, status: {isLoading}}},
        undefined,
        {},
        0,
    ]);
}

function getBankConnection() {
    return (
        <BankConnection
            policyID="policy1"
            feed={FEED}
        />
    );
}

function getPopupCloseCount() {
    return mockPopups.reduce((count, popup) => count + popup.close.mock.calls.length, 0);
}

describe('BankConnection (web)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        mockPopups.length = 0;
    });

    it.each([
        {description: 'a healthy feed refresh rerenders mid-login', expiration: VALID, isRefreshing: true, nextExpiration: VALID, openCount: 1, closeCount: 0, shouldCloseRHP: false},
        {description: 'a healthy feed refresh completes', expiration: VALID, isRefreshing: true, nextExpiration: RENEWED, openCount: 1, closeCount: 1, shouldCloseRHP: false},
        {description: 'an expired feed refresh completes', expiration: EXPIRED, isRefreshing: true, nextExpiration: VALID, openCount: 1, closeCount: 1, shouldCloseRHP: false},
        {description: 'an expired feed reconnect rerenders mid-login', expiration: EXPIRED, isRefreshing: false, nextExpiration: EXPIRED, openCount: 1, closeCount: 0, shouldCloseRHP: false},
        {description: 'an expired feed reconnect completes', expiration: EXPIRED, isRefreshing: false, nextExpiration: VALID, openCount: 1, closeCount: 1, shouldCloseRHP: true},
        {description: 'a healthy feed is opened outside a refresh', expiration: VALID, isRefreshing: false, nextExpiration: VALID, openCount: 0, closeCount: 0, shouldCloseRHP: true},
    ])('when $description', async ({expiration, isRefreshing, nextExpiration, openCount, closeCount, shouldCloseRHP}) => {
        // Given the bank connection step with the feed at its initial expiration
        await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {currentStep: CONST.COMPANY_CARD.STEP.BANK_CONNECTION, isRefreshing});
        mockFeedExpiration(expiration);
        const {rerender} = render(getBankConnection());

        // When it rerenders mid-login or after the login updates the expiration
        mockFeedExpiration(nextExpiration);
        rerender(getBankConnection());

        // Then the popup opens once and closes only when the login completes, and the panel closes only outside a refresh
        expect(mockOpenBankConnection).toHaveBeenCalledTimes(openCount);
        expect(getPopupCloseCount()).toBe(closeCount);
        expect(mockCloseRHPFlow.mock.calls.length > 0).toBe(shouldCloseRHP);
    });

    it('waits for the feed load before opening the bank popup', async () => {
        // Given a refresh started while the feed is still loading with a cached expiration
        await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {currentStep: CONST.COMPANY_CARD.STEP.BANK_CONNECTION, isRefreshing: true});
        mockFeedExpiration(VALID, true);
        const {rerender} = render(getBankConnection());

        // When the load finishes with a different expiration from the server
        mockFeedExpiration(RENEWED);
        rerender(getBankConnection());

        // Then the popup opens only after the load and stays open, because the new expiration is not a finished login
        expect(mockOpenBankConnection).toHaveBeenCalledTimes(1);
        expect(getPopupCloseCount()).toBe(0);
    });

    it('opens the bank popup again when the admin presses the retry link', async () => {
        // Given a refresh whose popup auto-opened
        await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {currentStep: CONST.COMPANY_CARD.STEP.BANK_CONNECTION, isRefreshing: true});
        mockFeedExpiration(VALID);
        render(getBankConnection());

        // When the admin presses the retry link
        fireEvent.press(screen.getByText('workspace.moreFeatures.companyCards.pendingBankLink'), {preventDefault: jest.fn()});

        // Then the popup opens again
        expect(mockOpenBankConnection).toHaveBeenCalledTimes(2);
    });
});

describe.each([
    {platform: 'web', Component: BankConnection},
    {platform: 'native', Component: BankConnectionNative},
])('BankConnection when adding cards ($platform)', ({Component}) => {
    const POLICY_ID = 'policy1';

    function mockFeedExpirations(amexExpiration: number, capitalOneExpiration: number, isAmexFeedLoading = false) {
        mockUseCardFeeds.mockReturnValue([
            {
                [AMEX_FEED]: {
                    feed: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT,
                    accountList: ['card'],
                    credentials: '',
                    expiration: amexExpiration,
                    status: {isLoading: isAmexFeedLoading},
                },
                [FEED]: {feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE, accountList: ['card'], credentials: '', expiration: capitalOneExpiration},
            },
            undefined,
            {},
            0,
        ]);
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        mockPopups.length = 0;
    });

    it.each([
        {description: 'closes the panel when the Amex sign-in renews the existing feed', amexExpiration: RENEWED, capitalOneExpiration: VALID, shouldClose: true},
        {description: 'stays open while the Amex sign-in is in progress', amexExpiration: VALID, capitalOneExpiration: VALID, shouldClose: false},
        {description: 'stays open when only a feed from another bank is renewed', amexExpiration: VALID, capitalOneExpiration: RENEWED, shouldClose: false},
    ])('$description', async ({amexExpiration, capitalOneExpiration, shouldClose}) => {
        // Given a workspace with an Amex feed, and an admin adding another card with the same Amex login
        await Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {data: {selectedBank: CONST.COMPANY_CARDS.BANKS.AMEX}});
        mockFeedExpirations(VALID, VALID);
        const {rerender} = render(<Component policyID={POLICY_ID} />);
        await waitForBatchedUpdates();
        expect(mockCloseRHPFlow).not.toHaveBeenCalled();

        // When the feeds update without a new feed being created
        mockFeedExpirations(amexExpiration, capitalOneExpiration);
        rerender(<Component policyID={POLICY_ID} />);
        await waitForBatchedUpdates();

        // Then the panel closes on the Amex feed only when that feed was signed in to again
        expect(mockCloseRHPFlow).toHaveBeenCalledTimes(shouldClose ? 1 : 0);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${POLICY_ID}`)).toBe(shouldClose ? AMEX_FEED : undefined);
    });

    it('stays open when the renewed expiration comes from loading the feed', async () => {
        // Given an admin adding cards while the existing Amex feed is still loading
        await Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {data: {selectedBank: CONST.COMPANY_CARDS.BANKS.AMEX}});
        mockFeedExpirations(VALID, VALID, true);
        const {rerender} = render(<Component policyID={POLICY_ID} />);
        await waitForBatchedUpdates();

        // When the load brings in a later expiration and then finishes
        mockFeedExpirations(RENEWED, VALID, true);
        rerender(<Component policyID={POLICY_ID} />);
        await waitForBatchedUpdates();
        mockFeedExpirations(RENEWED, VALID);
        rerender(<Component policyID={POLICY_ID} />);
        await waitForBatchedUpdates();

        // Then the panel stays open for the sign-in in progress
        expect(mockCloseRHPFlow).not.toHaveBeenCalled();
    });
});
