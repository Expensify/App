import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportTransactionItem from '@components/MoneyRequestReportView/MoneyRequestReportTransactionItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomCompanyCard} from '../utils/collections/card';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native');
// The card name has its own column only in the wide table, the narrow row shows a generic card label
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => ({
    __esModule: true,
    default: () => ({isLargeScreenWidth: true, shouldUseNarrowLayout: false, isInNarrowPaneModal: false}),
    useIsDisplayedInWideRHP: () => false,
}));
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({isLargeScreenWidth: true, shouldUseNarrowLayout: false, isInNarrowPaneModal: false}),
}));

const REPORT_ID = '12345';
const TRANSACTION_ID = '67890';
const CARD_ID = 4321;
const WORKSPACE_FEED_KEY = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123` as const;

const report: Report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    reportName: 'Test report',
};

const transaction: Transaction = {
    ...createRandomTransaction(0),
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    amount: 1000,
    currency: CONST.CURRENCY.USD,
    merchant: 'Test Merchant',
    cardID: CARD_ID,
    cardName: 'Name on the expense',
};

function renderRow() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ScreenWrapper testID="test">
                <PortalProvider>
                    <MoneyRequestReportTransactionItem
                        transactionID={TRANSACTION_ID}
                        reportOwnerLogin={undefined}
                        policyID={report.policyID}
                        report={report}
                        policy={undefined}
                        isSelectionModeEnabled={false}
                        toggleTransaction={jest.fn()}
                        handleOnPress={jest.fn()}
                        handleLongPress={jest.fn()}
                        isSelected={false}
                        dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        postedColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        columns={[CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.CARD, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]}
                        shouldBeHighlighted={false}
                    />
                </PortalProvider>
            </ScreenWrapper>
        </ComposeProviders>,
    );
}

describe('MoneyRequestReportTransactionItem - workspace cards', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should show and follow the name of a workspace card the viewer does not hold', async () => {
        // Given an expense on a company card that only appears in a workspace feed, as for an admin viewing a member's expense
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.set(WORKSPACE_FEED_KEY, {[CARD_ID]: {...createRandomCompanyCard(CARD_ID, {bank: 'vcf'}), cardName: 'Workspace Visa'}});
        });
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        renderRow();
        await waitForBatchedUpdatesWithAct();

        // Then it shows the card's name from the workspace feed rather than the name stored on the expense
        expect(screen.getByText('Workspace Visa')).toBeOnTheScreen();

        // When an admin renames the card
        await act(async () => {
            await Onyx.merge(WORKSPACE_FEED_KEY, {[CARD_ID]: {cardName: 'Renamed Visa'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the row follows the new name, because it reads the merged card list live
        expect(screen.getByText('Renamed Visa')).toBeOnTheScreen();
        expect(screen.queryByText('Workspace Visa')).not.toBeOnTheScreen();
    });
});
