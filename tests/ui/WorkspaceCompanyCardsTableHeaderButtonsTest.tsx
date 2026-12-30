import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WorkspaceCompanyCardsTableHeaderButtons from '@components/Tables/WorkspaceCompanyCardsTable/WorkspaceCompanyCardsTableHeaderButtons';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyCardFeedWithDomainID, CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type ReactNative from 'react-native';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

TestHelper.setupApp();

const POLICY_ID = 'policy123';
const DOMAIN_OR_WORKSPACE_ACCOUNT_ID = 11111111;
const FEED_NAME = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}` as CompanyCardFeedWithDomainID;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Plaid institution IDs are dynamic runtime feed names that CompanyCardFeedWithNumber cannot represent.
const PLAID_FEED = 'plaid.ins_123456' as CompanyCardFeedWithNumber;
const PLAID_FEED_NAME = `${PLAID_FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}` as CompanyCardFeedWithDomainID;
const COUNTRY_BY_IP = 'GB';
const EUR_COUNTRIES = ['DE', COUNTRY_BY_IP];

const VISA_FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const VISA_FEED_NAME = `${VISA_FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}` as CompanyCardFeedWithDomainID;
const DOMAIN_EMAIL_HOST = 'acme-corp.com';

const mockNavigateToFeedTransactions = jest.fn();

let mockBrokenFeedName: string | undefined;

let mockShouldUseNarrowLayout = false;

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({}),
}));

jest.mock('@hooks/useCardFeedErrors', () => ({
    __esModule: true,
    default: () => ({
        cardFeedErrors: mockBrokenFeedName ? {[mockBrokenFeedName]: {isFeedConnectionBroken: true, hasFeedErrors: false, hasWorkspaceErrors: false}} : {},
        shouldShowRbrForFeedNameWithDomainID: {},
    }),
}));

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html, onLinkPress}: {html: string; onLinkPress?: () => void}) => ReactMock.createElement(Text, {onPress: onLinkPress}, html.replaceAll(/<[^>]*>/g, ''));
});

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout, isMediumScreenWidth: false}),
}));

jest.mock('@libs/CardNavigationUtils', () => ({
    __esModule: true,
    default: jest.fn(),
    navigateToFeedTransactions: (feedKey: string) => {
        mockNavigateToFeedTransactions(feedKey);
    },
}));

function renderHeaderButtons(shouldShowViewTransactions: boolean, feedName: CompanyCardFeedWithDomainID = FEED_NAME) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <WorkspaceCompanyCardsTableHeaderButtons
                policyID={POLICY_ID}
                feedName={feedName}
                domainOrWorkspaceAccountID={DOMAIN_OR_WORKSPACE_ACCOUNT_ID}
                isLoading={false}
                canWriteCompanyCards
                shouldShowViewTransactions={shouldShowViewTransactions}
                CardFeedIcon={<View />}
            />
        </ComposeProviders>,
    );
}

describe('WorkspaceCompanyCardsTableHeaderButtons view transactions link', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('opens every expense on the feed, keyed the way the Search feed filter expects', async () => {
        // Given a browsable feed identified on this page as `<feed>#<domainID>`, which is a different key format
        // than the `<fundID>_<feed>` the Search feed filter uses — converting between the two is the whole point of this link
        renderHeaderButtons(true);

        await waitForBatchedUpdates();

        // When the admin taps the link. TextLink cancels the default anchor navigation before it calls onPress,
        // so the event needs a preventDefault stub or the press never reaches our handler
        fireEvent.press(screen.getByText('View transactions'), {preventDefault: jest.fn()});

        // Then navigation must receive the Search-shaped key, because a raw `<feed>#<domainID>` would leave Spend
        // showing an unresolved filter pill and no results
        expect(mockNavigateToFeedTransactions).toHaveBeenCalledWith(`${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}_${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}`);
    });

    it('hides the link while the feed is not browsable', async () => {
        // Given a feed that is still loading, pending, missing, or errored, so there are no transactions to navigate to yet
        renderHeaderButtons(false);

        // When the header renders in that state
        await waitForBatchedUpdates();

        // Then the link must be absent rather than disabled, because offering navigation into an empty
        // or not-yet-loaded Search view reads as a broken page
        expect(screen.queryByText('View transactions')).toBeNull();
    });
});

describe('WorkspaceCompanyCardsTableHeaderButtons settings button', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('keeps the Settings label on wide screens', async () => {
        // Given a wide layout, where there is room for the feed selector and a labelled button on the same row
        renderHeaderButtons(true);

        await waitForBatchedUpdates();

        // Then the button shows the cog and its label
        expect(screen.getByText('Settings')).toBeOnTheScreen();
    });

    it('keeps the Settings label on narrow screens too', async () => {
        // Given a narrow layout, which at one point collapsed this button to a cog-only circle
        mockShouldUseNarrowLayout = true;
        renderHeaderButtons(true);

        await waitForBatchedUpdates();

        // Then the label stays, because design chose one consistent icon + label button at every width
        // rather than swapping treatments between desktop and mobile
        expect(screen.getByText('Settings')).toBeOnTheScreen();
        expect(screen.getByLabelText('Settings')).toBeOnTheScreen();
    });
});

describe('WorkspaceCompanyCardsTableHeaderButtons supporting text', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('shows the domain name of the feed domain next to the feed type', async () => {
        // Given a commercial feed that belongs to a domain whose email is on a custom host,
        // so the domain name can't be confused with the workspace name the text falls back to
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}`, {settings: {companyCards: {[VISA_FEED]: {preferredPolicy: POLICY_ID}}}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}`, {email: `admin@${DOMAIN_EMAIL_HOST}`});

        // When the header renders
        renderHeaderButtons(false, VISA_FEED_NAME);
        await waitForBatchedUpdates();

        // Then the feed selector shows the domain name, because admins tell domain feeds apart by it
        expect(screen.getByText(new RegExp(`\\(${DOMAIN_EMAIL_HOST}\\)`))).toBeOnTheScreen();
    });
});

describe('WorkspaceCompanyCardsTableHeaderButtons broken connection link', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        mockBrokenFeedName = PLAID_FEED_NAME;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        mockBrokenFeedName = undefined;
    });

    it('reconnects a Plaid feed without a country in the stored country by IP', async () => {
        // Given a Plaid feed with no country of its own on a EUR workspace, which is the one case where the
        // country by IP decides the country; it is a non-default value so a missing read can't pass as the fallback
        await Onyx.set(ONYXKEYS.COUNTRY, COUNTRY_BY_IP);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, outputCurrency: CONST.CURRENCY.EUR});
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, {[CONST.CURRENCY.EUR]: {symbol: '€', name: 'Euro', ISO4217: CONST.CURRENCY.EUR, countries: EUR_COUNTRIES}});
        renderHeaderButtons(false, PLAID_FEED_NAME);
        await waitForBatchedUpdates();

        // When the admin taps the bank login link in the broken connection message
        fireEvent.press(screen.getByText(/log into your bank/));
        await waitForBatchedUpdates();

        // Then Plaid opens in the country by IP, because the feed has no country of its own to reconnect in
        expect((await Onyx.get(ONYXKEYS.ADD_NEW_COMPANY_CARD))?.data?.selectedCountry).toBe(COUNTRY_BY_IP);
    });
});
