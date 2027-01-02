import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MerchantRuleSuggestionBanner from '@components/MerchantRuleSuggestionBanner';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useMerchantRuleSuggestion from '@hooks/useMerchantRuleSuggestion';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {MerchantRuleSuggestion, Transaction} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useMerchantRuleSuggestion', () => jest.fn());
jest.mock('@libs/Navigation/Navigation');

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: () => ({key: 'route'}),
        useIsFocused: () => true,
    };
});

const REPORT_ID = '555';
const TRANSACTION_ID = '777';
const PERSONAL_PROMPT = 'to automatically apply this change to your future Starbucks expenses.';

const suggestion: MerchantRuleSuggestion = {
    transactionID: TRANSACTION_ID,
    reportIDs: {[TRANSACTION_ID]: REPORT_ID},
    editedFields: {[TRANSACTION_ID]: {category: true}},
};

const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID, merchant: 'Starbucks', category: 'Meals'});

function mockOffer(isPersonalRule: boolean) {
    jest.mocked(useMerchantRuleSuggestion).mockReturnValue({
        suggestion,
        transactionID: TRANSACTION_ID,
        fields: ['category'],
        editedTagLevels: undefined,
        transaction,
        policy: undefined,
        policyTags: undefined,
        isPersonalRule,
    });
}

function renderBanner() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <MerchantRuleSuggestionBanner
                reportID={REPORT_ID}
                policyID={undefined}
                isAnchoredToBottom
            />
        </ComposeProviders>,
    );
}

describe('MerchantRuleSuggestionBanner', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false}));
        await Onyx.set(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, suggestion);
        await Onyx.set(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${TRANSACTION_ID}`, {category: true});
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('offers a personal rule on a tracked expense, whose thread has no workspace', async () => {
        // Given a confirmed personal rule offer on a report with no policyID, as a self DM tracked expense thread has
        mockOffer(true);

        // When the callout renders on that report
        renderBanner();
        await waitForBatchedUpdatesWithAct();

        // Then it shows, because a personal rule does not need a workspace
        expect(screen.getByText(PERSONAL_PROMPT, {exact: false})).toBeOnTheScreen();
    });

    it('offers no workspace rule on a report with no workspace', async () => {
        // Given a workspace rule offer on a report with no policyID
        mockOffer(false);

        // When the callout renders on that report
        renderBanner();
        await waitForBatchedUpdatesWithAct();

        // Then nothing shows, because the workspace rule page needs a workspace to open on
        expect(screen.queryByText('Create a rule', {exact: false})).not.toBeOnTheScreen();
    });

    it('opens the personal rule over the expense rather than over Expense Rules', async () => {
        // Given a confirmed personal rule offer showing on an expense
        mockOffer(true);
        renderBanner();
        await waitForBatchedUpdatesWithAct();

        // When the user presses the link to create the rule
        fireEvent.press(screen.getByText('Create a rule'), {nativeEvent: {}, preventDefault: jest.fn()});

        // Then the rule page opens without switching the tab under it to Settings, so saving returns to the expense
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_RULES_ADD.getRoute(), {skipMatchingFullScreenRoute: true});
    });
});
