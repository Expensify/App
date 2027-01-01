import {act, renderHook} from '@testing-library/react-native';

import {SearchResultsContext} from '@components/Search/SearchContextDefinitions';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';

import {translate} from '@libs/Localize';
import {navigationRef} from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import {getSections, isTransactionReportGroupListItemType} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, SearchResults, Transaction} from '@src/types/onyx';

import React, {use} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 101;
const CURRENT_USER_EMAIL = 'receiver@example.com';
const VENDOR_ACCOUNT_ID = 202;
const VENDOR_EMAIL = 'vendor@example.com';
const SENDER_POLICY_ID = 'senderPolicy1';
const INVOICE_ROOM_ID = '300';
const PAID_INVOICE_ID = '301';
const UNPAID_INVOICE_ID = '302';

const suggestedSearches = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID);
const billsQueryJSON = buildSearchQueryJSON(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS].searchQuery);
const mockQueryContext = {
    currentSearchHash: billsQueryJSON?.hash ?? CONST.DEFAULT_NUMBER_ID,
    currentSearchKey: CONST.SEARCH.SEARCH_KEYS.BILLS,
    currentSearchQueryJSON: billsQueryJSON,
    suggestedSearches,
};

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => mockQueryContext,
}));

const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${mockQueryContext.currentSearchHash}` as const;
const translateEN = <TPath extends TranslationPaths>(key: TPath, ...parameters: TranslationParameters<TPath>) => translate(CONST.LOCALES.EN, key, ...parameters);

function buildInvoiceReport(reportID: string): Report {
    return createMock<Report>({
        reportID,
        chatReportID: INVOICE_ROOM_ID,
        parentReportID: INVOICE_ROOM_ID,
        type: CONST.REPORT.TYPE.INVOICE,
        policyID: SENDER_POLICY_ID,
        ownerAccountID: VENDOR_ACCOUNT_ID,
        managerID: CURRENT_USER_ACCOUNT_ID,
        total: -5000,
        currency: CONST.CURRENCY.USD,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        transactionCount: 1,
    });
}

function getBillRows(data: SearchResults['data']) {
    const [sections] = getSections({
        type: CONST.SEARCH.DATA_TYPES.BILL,
        data,
        currentAccountID: CURRENT_USER_ACCOUNT_ID,
        currentUserEmail: CURRENT_USER_EMAIL,
        queryJSON: billsQueryJSON,
        translate: translateEN,
        formatPhoneNumber: (phone) => phone,
        convertToDisplayString: (amount) => String(amount),
        bankAccountList: {},
        approvalRulesByPolicyID: undefined,
        conciergeReportID: undefined,
        dateFnsLocale: undefined,
        reportAttributes: undefined,
        isBillPayBetaEnabled: true,
    });
    return sections.filter(isTransactionReportGroupListItemType);
}

async function seedTwoInvoicesInIndividualRoom() {
    const invoiceRoom = createMock<Report>({
        reportID: INVOICE_ROOM_ID,
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
        policyID: SENDER_POLICY_ID,
        invoiceReceiver: {
            type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
            accountID: CURRENT_USER_ACCOUNT_ID,
        },
    });
    const paidInvoice = buildInvoiceReport(PAID_INVOICE_ID);
    const unpaidInvoice = buildInvoiceReport(UNPAID_INVOICE_ID);
    const paidTransaction = createMock<Transaction>({transactionID: 'tx_301', reportID: PAID_INVOICE_ID, amount: -5000, currency: CONST.CURRENCY.USD});
    const unpaidTransaction = createMock<Transaction>({transactionID: 'tx_302', reportID: UNPAID_INVOICE_ID, amount: -5000, currency: CONST.CURRENCY.USD});
    const senderPolicy = createMock<Policy>({id: SENDER_POLICY_ID, name: 'Vendor Policy', type: CONST.POLICY.TYPE.TEAM});

    const snapshotData = createMock<SearchResults['data']>({
        personalDetailsList: {
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL, displayName: 'Receiver'},
            [VENDOR_ACCOUNT_ID]: {accountID: VENDOR_ACCOUNT_ID, login: VENDOR_EMAIL, displayName: 'Vendor'},
        },
    });
    snapshotData[`${ONYXKEYS.COLLECTION.REPORT}${INVOICE_ROOM_ID}`] = invoiceRoom;
    snapshotData[`${ONYXKEYS.COLLECTION.REPORT}${PAID_INVOICE_ID}`] = paidInvoice;
    snapshotData[`${ONYXKEYS.COLLECTION.REPORT}${UNPAID_INVOICE_ID}`] = unpaidInvoice;
    snapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${paidTransaction.transactionID}`] = paidTransaction;
    snapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${unpaidTransaction.transactionID}`] = unpaidTransaction;
    snapshotData[`${ONYXKEYS.COLLECTION.POLICY}${SENDER_POLICY_ID}`] = senderPolicy;

    await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${INVOICE_ROOM_ID}`, invoiceRoom);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PAID_INVOICE_ID}`, paidInvoice);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${UNPAID_INVOICE_ID}`, unpaidInvoice);
    await Onyx.set(
        snapshotKey,
        createMock<SearchResults>({
            search: {
                hash: mockQueryContext.currentSearchHash,
                offset: 0,
                type: CONST.SEARCH.DATA_TYPES.BILL,
                hasMoreResults: false,
                hasResults: true,
                isLoading: false,
                count: 2,
                reportCount: 2,
                total: 10000,
                currency: CONST.CURRENCY.USD,
            },
            data: snapshotData,
        }),
    );
    await waitForBatchedUpdates();
}

function renderProvider() {
    return renderHook(() => use(SearchResultsContext), {
        wrapper: ({children}: {children: React.ReactNode}) => <SearchResultsProvider>{children}</SearchResultsProvider>,
    });
}

describe('SearchResultsProvider business invoice receiver policy overlay', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS, snapshotMergeKeys: CONST.SNAPSHOT_MERGE_KEYS});
        await IntlStore.load(CONST.LOCALES.EN);
        jest.spyOn(navigationRef, 'getCurrentRoute').mockReturnValue(undefined);
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('keeps Pay on the unpaid sibling invoice when paying one invoice as a business upgrades the shared room to an existing policy', async () => {
        // Given two unpaid invoices in a shared individual invoice room and an existing admin policy not in the search snapshot
        const existingPolicyID = 'existingPayerPolicy';
        const existingPolicy = createMock<Policy>({
            id: existingPolicyID,
            name: 'Existing Payer Policy',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: CURRENT_USER_EMAIL,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        });
        await seedTwoInvoicesInIndividualRoom();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${existingPolicyID}`, existingPolicy);
        await waitForBatchedUpdates();

        const {result} = renderProvider();

        // When one invoice is paid as a business, upgrading the shared invoice room in live Onyx and in the cached snapshot
        await act(async () => {
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${INVOICE_ROOM_ID}`,
                    value: {
                        invoiceReceiver: {
                            type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                            policyID: existingPolicyID,
                        },
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${PAID_INVOICE_ID}`,
                    value: {
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    },
                },
            ]);
            await waitForBatchedUpdates();
        });

        // Then SearchResultsProvider overlays the missing receiver policy from live Onyx so the unpaid sibling invoice keeps Pay
        const currentData = result.current.currentSearchResults?.data;
        expect(currentData?.[`${ONYXKEYS.COLLECTION.POLICY}${existingPolicyID}`]).toEqual(existingPolicy);
        const rows = getBillRows(currentData ?? {});
        expect(rows.find((row) => row.reportID === PAID_INVOICE_ID)?.action).toBe(CONST.SEARCH.ACTION_TYPES.PAID);
        expect(rows.find((row) => row.reportID === UNPAID_INVOICE_ID)).toMatchObject({
            reportID: UNPAID_INVOICE_ID,
            action: CONST.SEARCH.ACTION_TYPES.PAY,
            canPay: true,
        });
    });

    it('keeps Pay on the unpaid sibling invoice when paying one invoice as a business creates a new policy', async () => {
        // Given two unpaid invoices in a shared individual invoice room and no existing payer policy
        const newPolicyID = 'newPayerPolicy';
        const newPolicy = createMock<Policy>({
            id: newPolicyID,
            name: 'New Payer Policy',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: CURRENT_USER_EMAIL,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        });
        await seedTwoInvoicesInIndividualRoom();

        const {result} = renderProvider();

        // When paying the first invoice as a business creates the new policy and upgrades the shared invoice room
        await act(async () => {
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY}${newPolicyID}`,
                    value: newPolicy,
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${INVOICE_ROOM_ID}`,
                    value: {
                        invoiceReceiver: {
                            type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                            policyID: newPolicyID,
                        },
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${PAID_INVOICE_ID}`,
                    value: {
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    },
                },
            ]);
            await waitForBatchedUpdates();
        });

        // Then SearchResultsProvider overlays the newly created receiver policy so the unpaid sibling invoice keeps Pay
        const currentData = result.current.currentSearchResults?.data;
        expect(currentData?.[`${ONYXKEYS.COLLECTION.POLICY}${newPolicyID}`]).toEqual(newPolicy);
        const rows = getBillRows(currentData ?? {});
        expect(rows.find((row) => row.reportID === UNPAID_INVOICE_ID)).toMatchObject({
            reportID: UNPAID_INVOICE_ID,
            action: CONST.SEARCH.ACTION_TYPES.PAY,
            canPay: true,
        });
    });
});
