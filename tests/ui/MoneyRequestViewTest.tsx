import {act, fireEvent, render, renderHook, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {OfflineWithFeedbackProps} from '@components/OfflineWithFeedback';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useTheme from '@hooks/useTheme';

import {updateMoneyRequestTaxRate} from '@libs/actions/IOU/UpdateMoneyRequest';
import type * as UpdateMoneyRequest from '@libs/actions/IOU/UpdateMoneyRequest';
import Clipboard from '@libs/Clipboard';
import type * as DeviceCapabilities from '@libs/DeviceCapabilities';
import {setForceOffline} from '@libs/NetworkState';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists, Transaction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type {ViewStyle} from 'react-native';
import type {PartialDeep} from 'type-fest';

import escapeRegExp from 'lodash/escapeRegExp';
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The component renders outside a NavigationContainer here, so the screen-bound hook cannot read focus.
jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (suffix: string) => suffix);

let mockIsHovered = false;

jest.mock('@components/Hoverable', () => ({
    __esModule: true,
    default: ({children}: {children: ((isHovered: boolean) => React.ReactNode) | React.ReactNode}) => (typeof children === 'function' ? children(mockIsHovered) : children),
}));

jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<typeof DeviceCapabilities>('@libs/DeviceCapabilities'),
    hasHoverSupport: jest.fn(() => true),
}));

jest.mock('@libs/Clipboard', () => ({setString: jest.fn()}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@libs/actions/IOU/UpdateMoneyRequest', () => ({
    ...jest.requireActual<typeof UpdateMoneyRequest>('@libs/actions/IOU/UpdateMoneyRequest'),
    updateMoneyRequestTaxRate: jest.fn(),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    isHybridApp: jest.fn(() => false),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((num: number) => num.toString()),
        toLocaleDigit: jest.fn((digit: string) => digit),
    })),
);

jest.mock('@react-navigation/native', () => ({
    ...((): typeof NativeNavigation => {
        return jest.requireActual('@react-navigation/native');
    })(),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useIsFocused: jest.fn(() => true),
    useFocusEffect: jest.fn(),
    // Inline field inputs guard against leaving with an unsaved edit, which needs a navigator these tests don't render
    usePreventRemove: jest.fn(),
    useRoute: jest.fn(() => ({key: '', name: '', params: {reportID: '1'}})),
}));

// Mock heavy child components that are not relevant to the edit-field logic
jest.mock('@components/ReportActionItem/MoneyRequestReceiptView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string; children?: React.ReactNode}>>>('react-native');
    return () => <RN.View testID="money-request-receipt-view" />;
});

jest.mock('@pages/inbox/report/AnimatedEmptyStateBackground', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="animated-bg" />;
});

// Mock the legacy MenuItem (used for some fields like billable), but keep the real compound parts the migrated rows render with
jest.mock('@components/MenuItem', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string; children?: React.ReactNode}>>>('react-native');
    const {default: actualMenuItem} = jest.requireActual<{default: Record<string, unknown>}>('@components/MenuItem');
    return Object.assign(({title}: {title?: string}) => <RN.Text testID={`menu-item-simple-${title}`}>{title}</RN.Text>, {...actualMenuItem});
});

jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

// The real `convertToDisplayString` needs a seeded currency list/locale and otherwise returns '',
// which would hide the "Converted" suffix. Return a deterministic non-empty string instead.
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: jest.fn(() => ({
        convertToDisplayString: jest.fn((amountInCents = 0, currency = '') => `${currency}${amountInCents}`),
        getCurrencySymbol: jest.fn((currency = '') => `${currency}`),
        getCurrencyDecimals: jest.fn(() => 2),
        convertToDisplayStringWithoutCurrency: jest.fn((amountInCents = 0) => `${amountInCents}`),
    })),
    useCurrencyListState: jest.fn(() => ({})),
}));

TestHelper.setupGlobalFetchMock();

/**
 * Matches the accessibility label a compound field row builds from its name, followed by its value when it has one.
 * A row with an error is announced as needing review instead, e.g. `common.category. common.yourReviewIsRequired`.
 */
const fieldLabel = (name: string) => new RegExp(`^${escapeRegExp(name)}(,|\\. |$)`);

/** Matches the Amount row, whose name also carries the expense type, e.g. `iou.amount • iou.cash • Iou.reimbursable` */
const amountLabel = /^iou\.amount/;

/** An editable amount is the create expense form's amount input, holding the amount of the test expense */
const expectEditableAmountInput = () => expect(screen.getByDisplayValue(/^-?50\.00$/)).toBeOnTheScreen();

/** A read-only row keeps its label but is not pressable */
const expectReadOnlyRow = (label: RegExp) => {
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
    expect(screen.queryByRole('button', {name: label})).not.toBeOnTheScreen();
};

const currentUserAccountID = 10;
const currentUserEmail = 'test@test.com';
const policyID = 'policy_mrv_test';
const expenseReportID = 'expense_mrv_123';
const parentReportActionID = 'parent_action_mrv';
const transactionID = 'txn_mrv_test';
const GL_CODE_FIELD = 'GL Code';

const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};
const renderMoneyRequestView = (
    threadReport: ReturnType<typeof LHNTestUtils.getFakeReport>,
    policy?: PartialDeep<Policy>,
    readonly = false,
    hasParentPendingAction = false,
    reportFeedback: Pick<OfflineWithFeedbackProps, 'pendingAction' | 'errors'> = {},
) =>
    render(
        <OfflineWithFeedback {...reportFeedback}>
            <ComposeProviders components={[OnyxListItemProvider]}>
                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                    <MoneyRequestView
                        transactionThreadReport={threadReport}
                        parentReportID={expenseReportID}
                        expensePolicy={createMock<Policy>({
                            id: policyID,
                            type: CONST.POLICY.TYPE.TEAM,
                            role: CONST.POLICY.ROLE.ADMIN,
                            name: 'Test Policy',
                            owner: currentUserEmail,
                            outputCurrency: CONST.CURRENCY.USD,
                            ...policy,
                        })}
                        readonly={readonly}
                        hasParentPendingAction={hasParentPendingAction}
                    />
                </ScreenWrapperStatusContext.Provider>
            </ComposeProviders>
        </OfflineWithFeedback>,
    );

const countPendingOpacityLayers = (element: ReturnType<typeof screen.getByTestId>) => {
    let ancestor: typeof element | null = element;
    let layers = 0;
    while (ancestor) {
        // React Test Renderer leaves native View styles untyped.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        if (ancestor.type === View && StyleSheet.flatten<ViewStyle>(ancestor.props.style)?.opacity === 0.5) {
            layers += 1;
        }
        ancestor = ancestor.parent;
    }
    return layers;
};

describe('MoneyRequestView edit fields', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        initOnyxDerivedValues();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        mockShowConfirmModal.mockReset();
        jest.mocked(updateMoneyRequestTaxRate).mockClear();
        mockIsHovered = false;
        jest.mocked(Clipboard.setString).mockClear();
    });

    const setupTestData = async (isSettledReport = false) => {
        const iouReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: parentReportActionID,
            reportID: expenseReportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: transactionID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
            },
        };

        const transaction = {
            transactionID,
            reportID: expenseReportID,
            amount: 5000,
            currency: CONST.CURRENCY.USD,
            created: '2025-06-01',
            merchant: 'Coffee Shop',
            comment: {},
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserEmail});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserEmail, displayName: 'Test User'},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                name: 'Test Policy',
                owner: currentUserEmail,
                outputCurrency: CONST.CURRENCY.USD,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                stateNum: isSettledReport ? CONST.REPORT.STATE_NUM.APPROVED : CONST.REPORT.STATE_NUM.OPEN,
                statusNum: isSettledReport ? CONST.REPORT.STATUS_NUM.REIMBURSED : CONST.REPORT.STATUS_NUM.OPEN,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
                [parentReportActionID]: iouReportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        });
        await waitForBatchedUpdatesWithAct();

        return transaction;
    };

    it.each([
        {hasParent: false, hasErrors: false},
        {hasParent: false, hasErrors: true},
        {hasParent: true, hasErrors: true},
    ])('dims an offline UPDATE once with pending ancestor=$hasParent and retained errors=$hasErrors', async ({hasParent, hasErrors}) => {
        // Given details opened without inheriting the list row's pending opacity
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                pendingAction: hasErrors ? null : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errors: hasErrors ? {edit: 'Edit failed'} : undefined,
            });
        });
        const reportFeedback = hasParent ? {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : {};

        // When the transaction has its own pending action and an optional real report ancestor
        const view = renderMoneyRequestView(threadReport, undefined, false, hasParent, reportFeedback);
        await waitForBatchedUpdatesWithAct();

        if (hasErrors) {
            // When a failed update is retried, its previous error can remain until the retry succeeds
            if (!hasParent) {
                expect(countPendingOpacityLayers(screen.getByLabelText(amountLabel))).toBe(0);
            }
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
            });
            await waitForBatchedUpdatesWithAct();
        }

        // Then offline updates dim details and the inline receipt once, even with errors from a previous attempt
        expect(countPendingOpacityLayers(screen.getByLabelText(amountLabel))).toBe(1);
        expect(countPendingOpacityLayers(screen.getByTestId('money-request-receipt-view'))).toBe(1);
        expect(countPendingOpacityLayers(screen.getByLabelText(fieldLabel('common.merchant')))).toBe(1);
        expect(countPendingOpacityLayers(screen.getByLabelText(fieldLabel('common.report')))).toBe(1);
        expect(view.UNSAFE_getByType(MoneyRequestReceiptView).props.hasParentPendingAction).toBe(true);

        if (!hasParent) {
            // When the transaction-wide update settles before its field edits
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {pendingAction: null});
            });
            await waitForBatchedUpdatesWithAct();

            // Then field feedback resumes without leaving the whole expense dimmed
            expect(countPendingOpacityLayers(screen.getByLabelText(amountLabel))).toBe(0);
            expect(countPendingOpacityLayers(screen.getByTestId('money-request-receipt-view'))).toBe(0);
            expect(countPendingOpacityLayers(screen.getByLabelText(fieldLabel('common.report')))).toBe(1);
        }
    });

    it('limits offline report move feedback to the Report field', async () => {
        // Given an expense with only an offline report move pending
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});
        });

        // When the details render without an expense-wide pending action
        const view = renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then only the Report field receives pending feedback, not the rest of the expense
        const pendingFeedback = view.UNSAFE_getAllByType(OfflineWithFeedback).filter((feedback) => !!feedback.props.pendingAction);
        expect(pendingFeedback).toHaveLength(1);
        expect(pendingFeedback.some((feedback) => feedback.findAll((node) => node.props.accessibilityLabel === 'common.report').length > 0)).toBe(true);
    });

    it('shows additional fields from the default report table', async () => {
        // Given an expense whose MCC appears in the default report table.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012'});
        });

        // When the expense is opened before the user has saved a column preference.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the detail view shows the MCC without dropping the existing expense editor.
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
        expect(screen.getByLabelText('common.merchant').props.value).toBe('Coffee Shop');
    });

    it('shows additional fields in the saved column order and updates them when the preference changes', async () => {
        // Given an expense whose report column preference puts Exchange rate before MCC and omits Merchant.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {currency: CONST.CURRENCY.USD});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012', currency: CONST.CURRENCY.EUR, currencyConversionRate: '1.2345'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE, CONST.SEARCH.TABLE_COLUMNS.MCC, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
        });

        // When the expense detail view renders the configured columns.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then it shows the new rows in preference order and keeps the existing Merchant and Amount editors available.
        const additionalFields = screen.getAllByLabelText(/^(common\.exchangeRate|common\.mcc),/);
        expect(additionalFields).toHaveLength(2);
        expect(additionalFields.at(0)).toBe(screen.getByLabelText('common.exchangeRate, 1.2345 EUR/USD'));
        expect(additionalFields.at(1)).toBe(screen.getByLabelText('common.mcc, 0012'));
        expect(screen.getByLabelText('common.merchant').props.value).toBe('Coffee Shop');
        expectEditableAmountInput();

        // When the user turns off Exchange rate in the report's column settings.
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.MCC, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Exchange rate disappears even though the transaction still has conversion data.
        expect(screen.queryByLabelText(fieldLabel('common.exchangeRate'))).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
    });

    it('copies populated additional fields without making empty fields copyable', async () => {
        // Given selected additional fields with a populated MCC and an empty withdrawal ID.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.MCC, CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID]);
        });
        mockIsHovered = true;

        // When the user copies the displayed MCC from the expense details.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(within(screen.getByLabelText('common.mcc, 0012')).getByLabelText('common.copyToClipboard'), {nativeEvent: {}});

        // Then the displayed value reaches the clipboard, while the empty field keeps its placeholder without a copy action.
        expect(Clipboard.setString).toHaveBeenCalledWith('0012');
        expect(screen.getByLabelText('common.withdrawalID')).toBeOnTheScreen();
        expect(within(screen.getByLabelText('common.withdrawalID')).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
    });

    it.each([
        {name: 'cash', cardData: {cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME}, posted: '20261117', shouldShowPosted: false},
        {name: 'company card', cardData: {cardID: 123, managedCard: true}, posted: '20261117', shouldShowPosted: true},
        {name: 'personal card', cardData: {cardNumber: '1234'}, posted: '20261117', shouldShowPosted: true},
        {name: 'card with no posted date yet', cardData: {cardID: 123, managedCard: true}, posted: undefined, shouldShowPosted: true},
    ])('only shows the selected Posted field when applicable to a $name expense', async ({cardData, posted, shouldShowPosted}) => {
        // Given a selected Posted column, whose date only applies to imported card expenses.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...cardData, posted, mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.POSTED, CONST.SEARCH.TABLE_COLUMNS.MCC]);
        });

        // When the expense details resolve the saved columns for this expense type.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then card expenses retain Posted even before the date arrives, and other selected fields stay visible.
        expect(!!screen.queryByLabelText(fieldLabel('search.filters.posted'))).toBe(shouldShowPosted);
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
    });

    it('shows the Posted field in the same format as the Date field', async () => {
        // Given a card expense with a posted date and a selected Posted column.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {cardID: 123, managedCard: true, posted: '20261117'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.POSTED]);
        });

        // When the user opens the expense.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the posted date uses the yyyy-MM-dd format of the Date field, so both dates read the same way.
        expect(screen.getByLabelText('search.filters.posted, 2026-11-17')).toBeOnTheScreen();
    });

    it.each([
        {name: 'per diem', transactionData: {iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM}},
        {name: 'legacy per diem', transactionData: {comment: {customUnit: {name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL}}}},
        {name: 'time', transactionData: {iouRequestType: CONST.IOU.REQUEST_TYPE.TIME}},
    ])('hides the selected Tax code field for a $name expense', async ({transactionData}) => {
        // Given a selected Tax code column and tax data on an expense type that never supports taxes.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const taxPolicy = {tax: {trackingEnabled: true}, taxRates: {taxes: {TAX_10: {name: 'GST', value: '10%', previousTaxCode: 'old-tax-code'}}}};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...transactionData, taxCode: 'TAX_10', taxAmount: 500, mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE, CONST.SEARCH.TABLE_COLUMNS.MCC]);
        });

        // When this expense is opened in a workspace with tax tracking enabled.
        renderMoneyRequestView(threadReport, taxPolicy);
        await waitForBatchedUpdatesWithAct();

        // Then selecting a tax column does not introduce an inapplicable field or hide other selected fields.
        expect(screen.queryByLabelText(fieldLabel('workspace.taxes.taxCode'))).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
    });

    it('keeps the selected Tax code field for an ordinary expense', async () => {
        // Given an ordinary expense with a customized tax code, which remains applicable to this expense type.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const taxPolicy = {tax: {trackingEnabled: true}, taxRates: {taxes: {TAX_10: {name: 'GST', value: '10%', previousTaxCode: 'old-tax-code'}}}};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode: 'TAX_10', taxAmount: 500});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]);
        });

        // When the user opens the expense with Tax code selected.
        renderMoneyRequestView(threadReport, taxPolicy);
        await waitForBatchedUpdatesWithAct();

        // Then the visibility exclusions leave the ordinary expense's tax code available.
        expect(screen.getByLabelText('workspace.taxes.taxCode, TAX_10')).toBeOnTheScreen();
    });

    it('keeps the selected Tax code field visible when an ordinary expense has no tax code', async () => {
        // Given an ordinary expense without a tax code while the workspace has tax tracking enabled.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const taxPolicy = {tax: {trackingEnabled: true}, taxRates: {taxes: {TAX_10: {name: 'GST', value: '10%', previousTaxCode: 'old-tax-code'}}}};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode: '', taxAmount: 0});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]);
        });

        // When the user opens the expense with Tax code selected.
        renderMoneyRequestView(threadReport, taxPolicy);
        await waitForBatchedUpdatesWithAct();

        // Then the applicable row stays visible without a value or a copy action.
        const taxCodeField = screen.getByLabelText('workspace.taxes.taxCode');
        expect(taxCodeField).toBeOnTheScreen();
        expect(within(taxCodeField).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
    });

    it('hides the selected Tax code field when the workspace does not track tax and the expense has no tax', async () => {
        // Given a selected Tax code column on an expense without tax in a workspace with tax tracking off.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE, CONST.SEARCH.TABLE_COLUMNS.MCC]);
        });

        // When the user opens the expense.
        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: false}});
        await waitForBatchedUpdatesWithAct();

        // Then Tax code is hidden like the Tax field, while other selected fields stay visible.
        expect(screen.queryByLabelText(fieldLabel('common.tax'))).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('workspace.taxes.taxCode'))).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
    });

    it('keeps the selected Tax code field when the workspace stopped tracking tax but the expense still has a tax code', async () => {
        // Given an expense that kept its tax code after the workspace turned tax tracking off.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const taxPolicy = {tax: {trackingEnabled: false}, taxRates: {taxes: {TAX_10: {name: 'GST', value: '10%', previousTaxCode: 'old-tax-code'}}}};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode: 'TAX_10', taxAmount: 500});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]);
        });

        // When the user opens the expense.
        renderMoneyRequestView(threadReport, taxPolicy);
        await waitForBatchedUpdatesWithAct();

        // Then Tax code stays visible like the Tax field, which still shows the stale tax.
        expect(screen.getByLabelText(fieldLabel('common.tax'))).toBeOnTheScreen();
        expect(screen.getByLabelText('workspace.taxes.taxCode, TAX_10')).toBeOnTheScreen();
    });

    it('hides the selected GL code fields when the expense does not show Category or Tag', async () => {
        // Given selected Category and Tag GL code columns in a workspace without categories or tags.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, CONST.SEARCH.TABLE_COLUMNS.MCC]);
        });

        // When the user opens the expense.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the GL code fields are hidden like the Category and Tag fields they belong to.
        expect(screen.queryByLabelText(fieldLabel('common.category'))).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('common.categoryGLCode'))).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('common.tagGLCode'))).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
    });

    it('shows the selected GL code fields when the expense shows Category and Tag', async () => {
        // Given an expense with a category and tag that both have GL codes.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {Travel: {name: 'Travel', enabled: true, [GL_CODE_FIELD]: 'CAT-100'}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
                Location: {name: 'Location', orderWeight: 0, required: false, tags: {Berlin: {name: 'Berlin', enabled: true, [GL_CODE_FIELD]: 'TAG-200'}}},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {category: 'Travel', tag: 'Berlin'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE]);
        });

        // When the user opens the expense.
        renderMoneyRequestView(threadReport, {areCategoriesEnabled: true, areTagsEnabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then both GL codes are shown.
        expect(screen.getByLabelText('common.categoryGLCode, CAT-100')).toBeOnTheScreen();
        expect(screen.getByLabelText('common.tagGLCode, TAG-200')).toBeOnTheScreen();
    });

    it('shows the scan status without a copy action in amount fields while the receipt is scanning', async () => {
        // Given selected amount columns on an expense whose receipt is still scanning, so it has no amount yet.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const attendeePolicy = {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, attendeePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING, source: 'receipt.jpg'},
            });
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [
                CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE,
            ]);
        });
        mockIsHovered = true;

        // When the user opens the expense.
        renderMoneyRequestView(threadReport, attendeePolicy);
        await waitForBatchedUpdatesWithAct();

        // Then every amount field shows the scan status instead of an amount, and the status cannot be copied.
        const purchaseAmountField = screen.getByLabelText('common.purchaseAmount, iou.receiptStatusTitle');
        const totalField = screen.getByLabelText('common.total, iou.receiptStatusTitle');
        const perAttendeeField = screen.getByLabelText('iou.totalPerAttendee, iou.receiptStatusTitle');
        expect(within(purchaseAmountField).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
        expect(within(totalField).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
        expect(within(perAttendeeField).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
    });

    it('keeps workspace column preferences out of personal IOUs', async () => {
        // Given a personal IOU and an account-wide preference to display MCC in workspace expense reports.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {type: CONST.REPORT.TYPE.IOU});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {mcc: '0012'});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.MCC, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
        });

        // When the personal expense is opened.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the amount renders without the configured workspace field.
        expect(screen.getByLabelText(amountLabel)).toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('common.mcc'))).not.toBeOnTheScreen();
    });

    it('includes the report owner in the per-attendee total when no attendees are listed', async () => {
        // Given a $100 expense with no explicit attendees in a workspace that tracks them.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const attendeePolicy = {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, attendeePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {amount: -10000});
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
        });

        // When the configured per-attendee field renders.
        renderMoneyRequestView(threadReport, attendeePolicy);
        await waitForBatchedUpdatesWithAct();

        // Then the report owner's share is the full expense, as it is in the table.
        expect(screen.getByLabelText('iou.totalPerAttendee, USD10000')).toBeOnTheScreen();
    });

    it('should show amount and merchant as editable when report is open', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();

        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expectEditableAmountInput();
        });

        // An editable merchant is a text input holding the merchant
        await waitFor(() => {
            expect(screen.getByDisplayValue('Coffee Shop')).toBeOnTheScreen();
        });
    });

    it('shows the fields of an editable expense as inputs edited in place', async () => {
        // Given an open expense the user can edit
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the amount, description, merchant and date are inputs holding the saved values, and none of the rows
        // that open a page are left
        await waitFor(() => {
            expect(screen.getByLabelText('common.merchant').props.value).toBe('Coffee Shop');
        });
        expect(screen.getByLabelText('common.description')).toBeOnTheScreen();
        expect(screen.getByLabelText('common.date').props.value).toBe('2025-06-01');
        // The fixture stores a positive amount on an expense report, which the view shows as a negative one
        expect(screen.getByLabelText(amountLabel).props.value).toBe('-50.00');
    });

    it('shows no empty-state background behind the fields', async () => {
        // Given an open expense, whose view starts with its fields rather than an empty chat
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the chat's empty-state illustration doesn't peek through above the fields
        await waitFor(() => {
            expect(screen.getByLabelText('common.merchant')).toBeOnTheScreen();
        });
        expect(screen.queryByTestId('animated-bg')).not.toBeOnTheScreen();
    });

    it('edits the amount and merchant of a receipt being scanned in place', async () => {
        // Given an open expense whose receipt is still being scanned, so its amount and merchant are not known yet
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING, source: 'receipt.jpg'},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then both fields are empty inputs the user can type in without waiting for the scan, rather than rows that
        // open a page, and neither shows the placeholder zero or the scan's status as if it were a value
        await waitFor(() => {
            expect(screen.getByLabelText('common.merchant').props.value).toBe('');
        });
        expect(screen.getByLabelText(amountLabel).props.value).toBe('');
    });

    it('edits the amount of a receipt whose scan failed in place', async () => {
        // Given an open expense whose receipt could not be scanned, so it still has no amount
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 0,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the amount is an empty input to type the missing amount in, instead of a row that opens the amount page
        await waitFor(() => {
            expect(screen.getByLabelText(amountLabel).props.value).toBe('');
        });
    });

    it('locks the fields of a settled expense', async () => {
        // Given a settled expense, whose amount, merchant and date can no longer be edited
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData(true);

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then each of them is a locked field showing its value, as an input would invite an edit that cannot be saved
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.merchant'))).toHaveTextContent('common.merchantCoffee Shop');
        });
        expect(screen.getByLabelText(fieldLabel('common.date'))).toHaveTextContent('common.date2025-06-01');
        expect(screen.getByLabelText(amountLabel).props.value).toBeUndefined();
        expect(screen.queryByLabelText('common.merchant')).toBeNull();
        expect(screen.queryByLabelText('common.date')).toBeNull();
    });

    it('locks the description of an expense when its report and policy are archived', async () => {
        // Given an editable expense whose report and policy are both archived, which Auth rejects edits for
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`, {private_isArchived: '2026-04-22 10:00:00'});
        });

        // When the expense view renders
        renderMoneyRequestView(threadReport, {archivedDate: '2026-04-22 10:00:00'});
        await waitForBatchedUpdatesWithAct();

        // Then the description is a locked field, not an input
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.description'))).toBeOnTheScreen();
        });
        expect(screen.getByLabelText(fieldLabel('common.description')).props.value).toBeUndefined();
    });

    it('shows the value of a locked field in the standard text color', async () => {
        // Given a settled expense, whose merchant is a locked field
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData(true);
        // Read before the view renders, as a later render would replace the view on the screen
        const standardColor = renderHook(() => useTheme()).result.current.text;

        // When the expense view renders
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the merchant takes the standard text color rather than the muted one, since the field's disabled fill already marks it as locked
        await waitFor(() => {
            expect(screen.getByText('Coffee Shop')).toBeOnTheScreen();
        });
        expect(screen.getByText('Coffee Shop')).toHaveStyle({color: standardColor});
    });

    it('shows the category and tag from the report policy as dropdown fields when nothing is selected yet', async () => {
        // Given an open expense with no category or tag yet, on a workspace with categories and tags
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {
                Travel: {name: 'Travel', enabled: true},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
                Location: {name: 'Location', orderWeight: 0, required: false, tags: {Berlin: {name: 'Berlin', enabled: true}}},
            });
        });

        // When the expense view renders
        renderMoneyRequestView(threadReport, {areCategoriesEnabled: true, areTagsEnabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then both show from the report's workspace, as fields that report a closed list, which is how a field that
        // opens its list in place reads
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.category')).props.accessibilityState).toMatchObject({expanded: false});
        });
        expect(screen.getByLabelText(fieldLabel('Location')).props.accessibilityState).toMatchObject({expanded: false});
    });

    describe.each([
        {reportStatus: 'approved', statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
        {reportStatus: 'paid', statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
    ])('category visibility on $reportStatus expenses', ({statusNum}) => {
        const setupCategoryExpense = async (policyOverrides: PartialDeep<Policy> = {}, category = '', hasEnabledCategories = true) => {
            const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
            const categoryPolicy = {
                role: CONST.POLICY.ROLE.USER,
                owner: 'admin@test.com',
                areCategoriesEnabled: true,
                requiresCategory: false,
                autoCategorizeNewExpenses: false,
                ...policyOverrides,
            };
            await setupTestData();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, categoryPolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
                    managerID: 999,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {category});
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {
                    Travel: {name: 'Travel', enabled: hasEnabledCategories},
                });
            });
            return {threadReport, categoryPolicy};
        };

        it('hides an empty optional category for an employee who cannot edit', async () => {
            // Given enabled category options on a finalized expense that the employee can no longer code.
            const {threadReport, categoryPolicy} = await setupCategoryExpense();

            // When the employee opens the expense, without forcing the entire view into readonly mode.
            renderMoneyRequestView(threadReport, categoryPolicy);
            await waitForBatchedUpdatesWithAct();

            // Then an empty selector is omitted rather than inviting an unavailable edit.
            expect(screen.getByLabelText(amountLabel)).toBeOnTheScreen();
            expect(screen.queryByLabelText(fieldLabel('common.category'))).not.toBeOnTheScreen();
        });

        it('keeps a saved category visible even when it is no longer enabled', async () => {
            // Given a historical category that the employee cannot edit or select again.
            const {threadReport, categoryPolicy} = await setupCategoryExpense({}, 'Travel', false);

            // When the finalized expense is opened.
            renderMoneyRequestView(threadReport, categoryPolicy);
            await waitForBatchedUpdatesWithAct();

            // Then hiding empty selectors does not hide the saved category.
            expectReadOnlyRow(fieldLabel('common.category'));
            expect(screen.getByLabelText('common.category, Travel')).toBeOnTheScreen();
        });

        it.each([false, true])('keeps a missing-category error visible with enabled options: %p', async (hasEnabledCategories) => {
            // Given a required but empty category with a server violation, independent of option availability.
            const {threadReport, categoryPolicy} = await setupCategoryExpense({requiresCategory: true}, '', hasEnabledCategories);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
                ]);
            });

            // When the employee opens the finalized expense without coding permission.
            renderMoneyRequestView(threadReport, categoryPolicy);
            await waitForBatchedUpdatesWithAct();

            // Then the row still surfaces the error without granting editing access.
            expectReadOnlyRow(fieldLabel('common.category'));
            expect(screen.getByText('violations.missingCategory.')).toBeOnTheScreen();
        });

        it.each(['admin', 'manager'] as const)('keeps an empty category editable for the %s', async (viewer) => {
            // Given a workspace admin or report manager who retains coding permission after finalization.
            const {threadReport, categoryPolicy} = await setupCategoryExpense({role: viewer === 'admin' ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER});
            if (viewer === 'manager') {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {managerID: currentUserAccountID});
                });
            }

            // When that viewer opens the expense.
            renderMoneyRequestView(threadReport, categoryPolicy);
            await waitForBatchedUpdatesWithAct();

            // Then the empty selector remains available because this viewer can still act on it.
            expect(screen.getByRole('button', {name: fieldLabel('common.category')})).toBeOnTheScreen();
            expect(screen.getByLabelText(fieldLabel('common.category')).props.accessibilityState).toMatchObject({expanded: false});
        });
    });

    it.each([false, true])('omits a tag list without tags while preserving an enabled sibling: %p', async (hasEnabledSibling) => {
        // Given an editable, untagged expense and an empty list in the shape returned by the API.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        const tagLists = createMock<PolicyTagLists>({
            Empty: {name: 'Empty', orderWeight: 0, required: false},
            ...(hasEnabledSibling ? {Location: {name: 'Location', orderWeight: 1, required: false, tags: {Berlin: {name: 'Berlin', enabled: true}}}} : {}),
        });
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, tagLists);
        });

        // When the preview computes tag rows, including independent levels with no selected value.
        renderMoneyRequestView(threadReport, {areTagsEnabled: true, hasMultipleTagLists: hasEnabledSibling});
        await waitForBatchedUpdatesWithAct();

        // Then the preview renders without the empty row and retains any editable sibling at its original level.
        await waitFor(() => {
            expect(screen.getByLabelText(amountLabel)).toBeOnTheScreen();
        });
        expect(screen.queryByLabelText(fieldLabel('Empty'))).not.toBeOnTheScreen();
        if (hasEnabledSibling) {
            expect(screen.getByLabelText(fieldLabel('Location'))).toBeOnTheScreen();
        } else {
            expect(screen.queryByLabelText(fieldLabel('Location'))).not.toBeOnTheScreen();
        }
    });

    it('shows the attendees and report of an editable expense as dropdown fields', async () => {
        // Given an open expense on a Control workspace that tracks attendees
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();

        // When the expense view renders
        renderMoneyRequestView(threadReport, {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then both are fields that report a closed list, which is how a field that opens its list in place reads,
        // instead of rows that open a page of their own
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('iou.attendees')).props.accessibilityState).toMatchObject({expanded: false});
        });
        expect(screen.getByLabelText(fieldLabel('common.report')).props.accessibilityState).toMatchObject({expanded: false});
    });

    it('shows the report of a per diem expense as a dropdown field', async () => {
        // Given an open per diem expense on a workspace with per diem rates, whose report list keeps it on workspaces
        // that can take its rates the same way the report page does
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        const policyWithPerDiem = {customUnits: {perDiem: {customUnitID: 'perDiem', name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL, enabled: true}}};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policyWithPerDiem);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM});
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense view renders
        renderMoneyRequestView(threadReport, policyWithPerDiem);
        await waitForBatchedUpdatesWithAct();

        // Then the report is a field that opens its list in place, as it is for a manual expense, instead of a row
        // that opens the report page
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.report')).props.accessibilityState).toMatchObject({expanded: false});
        });
    });

    it('marks selectable toggle labels for multi-field copying', async () => {
        // Given an expense that displays the Reimbursable and Billable toggles
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();

        // When the expense details are rendered
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then both selectable labels carry the marker used by the multi-field selection scraper
        await waitFor(() => {
            const toggleLabels = [screen.getByText('Iou.reimbursable', {includeHiddenElements: true}), screen.getByText('common.billable', {includeHiddenElements: true})];

            for (const toggleLabel of toggleLabels) {
                expect(toggleLabel).toHaveProp('dataSet', expect.objectContaining({[CONST.COPYABLE_TEXT_ELEMENT]: true}));
                expect(toggleLabel).not.toHaveProp('dataSet', expect.objectContaining({[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}));
            }
        });
    });

    it.each([
        {reportType: CONST.REPORT.TYPE.INVOICE, billable: false, ownerAccountID: currentUserAccountID},
        {reportType: CONST.REPORT.TYPE.INVOICE, billable: true, ownerAccountID: currentUserAccountID},
        {reportType: CONST.REPORT.TYPE.INVOICE, billable: true, ownerAccountID: 20},
        {reportType: CONST.REPORT.TYPE.EXPENSE, billable: false, ownerAccountID: currentUserAccountID},
    ])('only shows Billable on expenses, not invoices ($reportType, billable: $billable, owner: $ownerAccountID)', async ({reportType, billable, ownerAccountID}) => {
        // Given a workspace that allows billable expenses, including invoices with a saved billable value
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {type: reportType, ownerAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {billable});
        });

        // When the sender or recipient opens the transaction details
        renderMoneyRequestView(threadReport, {disabledFields: {defaultBillable: false}});
        await waitForBatchedUpdatesWithAct();

        // Then invoice details hide Billable without removing it from ordinary expenses
        expect(screen.getByLabelText(amountLabel)).toBeOnTheScreen();
        if (reportType === CONST.REPORT.TYPE.INVOICE) {
            expect(screen.queryByText('common.billable', {includeHiddenElements: true})).not.toBeOnTheScreen();
        } else {
            expect(screen.getByText('common.billable', {includeHiddenElements: true})).toBeOnTheScreen();
        }
    });

    it('hides the Category and Tag rows when the categories and tags belong to a different policy', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}someOtherPolicy`, {
                Travel: {name: 'Travel', enabled: true},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}someOtherPolicy`, {
                Location: {name: 'Location', orderWeight: 0, required: false, tags: {Berlin: {name: 'Berlin', enabled: true}}},
            });
        });

        renderMoneyRequestView(threadReport, {areCategoriesEnabled: true, areTagsEnabled: true});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByDisplayValue('Coffee Shop')).toBeOnTheScreen();
        });
        expect(screen.queryByLabelText(fieldLabel('common.category'))).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('Location'))).not.toBeOnTheScreen();
    });

    const renderOtherUsersUnreportedExpenseWithTag = async (transactionOverrides: Partial<Transaction> = {}) => {
        const selfDMReportID = 'self_dm_mrv_tags';
        const otherUserAccountID = 20;
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: selfDMReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                ownerAccountID: otherUserAccountID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, {
                [parentReportActionID]: {
                    ...LHNTestUtils.getFakeReportAction(),
                    reportActionID: parentReportActionID,
                    reportID: selfDMReportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: otherUserAccountID,
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                        IOUTransactionID: transactionID,
                        amount: 5000,
                        currency: CONST.CURRENCY.USD,
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                tag: 'Engineering:Berlin:Floor 2',
                ...transactionOverrides,
            });

            // The viewer's own default workspace has a single, unrelated tag list
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, policyID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {areTagsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
                Tag: {name: 'Tag', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        render(
            <ComposeProviders components={[OnyxListItemProvider]}>
                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                    <MoneyRequestView
                        transactionThreadReport={threadReport}
                        parentReportID={selfDMReportID}
                        expensePolicy={undefined}
                    />
                </ScreenWrapperStatusContext.Provider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    it("shows another user's full unreported expense tag in a single row instead of the viewer's own workspace tag lists", async () => {
        // Given an unreported self-DM expense with a three-level tag that was created by another user
        // When the viewer opens the expense
        await renderOtherUsersUnreportedExpenseWithTag();

        // Then a single generic tag row shows every level of the expense's tag, since the viewer can't see the owner's tag list names
        await waitFor(() => {
            expect(screen.getAllByLabelText(fieldLabel('common.tag'))).toHaveLength(1);
        });
        expect(screen.getByText('Engineering, Berlin, Floor 2')).toBeOnTheScreen();
        expect(screen.queryByLabelText(fieldLabel('Tag'))).not.toBeOnTheScreen();
    });

    it("keeps the full tag row read-only when a domain admin views another user's unreported managed card expense", async () => {
        // Given another user's unreported managed card expense, which a domain admin is allowed to edit
        // When the domain admin opens the expense
        await renderOtherUsersUnreportedExpenseWithTag({managedCard: true});

        // Then the full tag row can't be pressed, because editing it would use the admin's own unrelated tag lists and could clear the owner's tag
        await waitFor(() => {
            expectReadOnlyRow(fieldLabel('common.tag'));
        });
        expect(screen.getByText('Engineering, Berlin, Floor 2')).toBeOnTheScreen();
    });

    it('should show tax fields when tax tracking is disabled but transaction has tax data', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                taxCode: 'TAX_10',
                taxAmount: 500,
                taxValue: '10%',
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: false}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.tax'))).toBeOnTheScreen();
            expect(screen.getByLabelText(fieldLabel('iou.taxAmount'))).toBeOnTheScreen();
        });
    });

    describe('distance tax removal', () => {
        afterEach(async () => {
            await act(async () => {
                setForceOffline(false);
            });
        });

        const setupDistanceTax = async ({taxEnabled = false, invalid = true, readonly = false, taxCode = 'TAX_10', taxValue = '10%'} = {}) => {
            const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
            const distancePolicy = {
                tax: {trackingEnabled: true},
                taxRates: {
                    defaultExternalID: 'default',
                    foreignTaxDefault: 'default',
                    taxes: {
                        default: {name: 'Destination tax', value: '20%'},
                        exempt: {name: 'Exempt tax', value: '0%'},
                    },
                },
                customUnits: {
                    distance: {
                        customUnitID: 'distance',
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {taxEnabled, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {rate: {customUnitRateID: 'rate', name: 'Mileage', rate: 50, currency: CONST.CURRENCY.USD, enabled: true}},
                    },
                },
            };
            await setupTestData();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, distancePolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    comment: {customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: 'rate', quantity: 100}},
                    taxCode,
                    taxValue,
                    taxAmount: 500,
                });
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    invalid ? [{name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}] : [],
                );
            });
            renderMoneyRequestView(threadReport, distancePolicy, readonly);
            await waitForBatchedUpdatesWithAct();
        };

        it.each([
            ['common.tax', false],
            ['iou.taxAmount', false],
            ['common.tax', true],
            ['iou.taxAmount', true],
        ] as const)('removes invalid distance tax from %s when distance tax tracking is %p', async (field, taxEnabled) => {
            // Given a moved distance expense whose retained tax is invalid in the destination workspace.
            await setupDistanceTax({taxEnabled});
            mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});

            // When the user opens either tax row and confirms deletion instead of entering a manual tax editor.
            fireEvent.press(screen.getByRole('button', {name: fieldLabel(field)}), {});
            await waitForBatchedUpdatesWithAct();

            // Then both disabled tracking and an unavailable tax code allow all retained tax fields to be cleared.
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: taxEnabled ? 'violations.taxOutOfPolicy' : 'iou.taxDisabledAlert.title',
                    confirmText: 'iou.taxDisabledAlert.confirmText',
                }),
            );
            expect(updateMoneyRequestTaxRate).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestTaxRate).toHaveBeenCalledWith(expect.objectContaining({transactionID, taxCode: '', taxValue: '', taxAmount: 0}));
        });

        it.each(['common.tax', 'iou.taxAmount'])('keeps the rate empty after offline removal from %s despite a selectable default', async (field) => {
            // Given invalid carried tax and a destination workspace with an enabled 20% default.
            await setupDistanceTax({taxEnabled: true});
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxName: 'Previous tax'});
            });
            mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
            jest.mocked(updateMoneyRequestTaxRate).mockImplementationOnce(jest.requireActual<typeof UpdateMoneyRequest>('@libs/actions/IOU/UpdateMoneyRequest').updateMoneyRequestTaxRate);

            // When removal applies the real optimistic transaction update while offline.
            await act(async () => {
                setForceOffline(true);
            });
            fireEvent.press(screen.getByRole('button', {name: fieldLabel(field)}), {});
            await waitForBatchedUpdatesWithAct();

            // Then the visible read-only row has no rate, rather than inheriting the destination default.
            expectReadOnlyRow(/^common\.tax$/);
            expect(screen.getByLabelText(/^iou\.taxAmount, USD0$/)).toBeOnTheScreen();
            expect(screen.queryByText(/Destination tax|Previous tax|20%|10%/)).not.toBeOnTheScreen();

            // When the server clears the fields with null, Onyx removes them instead of retaining empty strings.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode: null, taxValue: null});
            });

            // Then a persisted cleared rate still does not display the policy default.
            expectReadOnlyRow(/^common\.tax$/);
            expect(screen.queryByText(/Destination tax|Previous tax|20%|10%/)).not.toBeOnTheScreen();
        });

        it.each([
            ['default', '20%'],
            ['exempt', '0%'],
        ])('keeps the valid %s distance tax visible and read-only', async (taxCode, taxValue) => {
            // Given a valid stored distance tax, including a legitimate zero-percent rate.
            await setupDistanceTax({taxEnabled: true, invalid: false, taxCode, taxValue});

            // When the expense details are displayed, the stored rate is not treated as a removal.
            // Then its percentage remains visible without allowing manual edits.
            expectReadOnlyRow(new RegExp(`^common\\.tax, .*${escapeRegExp(taxValue)}`));
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(updateMoneyRequestTaxRate).not.toHaveBeenCalled();
        });

        it.each(['common.tax', 'iou.taxAmount'])('leaves distance tax unchanged when removal from %s is cancelled', async (field) => {
            // Given retained distance tax and a user who declines the deletion confirmation.
            await setupDistanceTax();
            mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});

            // When the confirmation is cancelled from either tax row.
            fireEvent.press(screen.getByRole('button', {name: fieldLabel(field)}), {});
            await waitForBatchedUpdatesWithAct();

            // Then cancellation never updates the expense.
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestTaxRate).not.toHaveBeenCalled();
        });

        it.each([
            {invalid: false, readonly: false},
            {invalid: true, readonly: true},
        ])('keeps distance tax read-only for %p', async ({invalid, readonly}) => {
            // Given valid distance tax or an invalid expense that this viewer cannot edit.
            await setupDistanceTax({taxEnabled: true, invalid, readonly});

            // When the distance expense details are displayed.
            // Then neither tax row offers editing or deletion, while the values remain visible for copying.
            for (const field of ['common.tax', 'iou.taxAmount']) {
                expectReadOnlyRow(fieldLabel(field));
            }
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(updateMoneyRequestTaxRate).not.toHaveBeenCalled();
        });

        it('allows residual distance tax to be removed without a tax code', async () => {
            // Given disabled distance tax tracking and an expense with only a retained tax value and amount.
            await setupDistanceTax({taxCode: ''});
            mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});

            // When the user confirms removal from the otherwise hidden tax amount row.
            fireEvent.press(screen.getByRole('button', {name: fieldLabel('iou.taxAmount')}), {});
            await waitForBatchedUpdatesWithAct();

            // Then the residual tax is still removable.
            expect(updateMoneyRequestTaxRate).toHaveBeenCalledWith(expect.objectContaining({taxCode: '', taxValue: '', taxAmount: 0}));
        });
    });

    it('should not show tax fields when tax tracking is disabled and transaction has no tax data', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: false}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.queryByLabelText(fieldLabel('common.tax'))).not.toBeOnTheScreen();
            expect(screen.queryByLabelText(fieldLabel('iou.taxAmount'))).not.toBeOnTheScreen();
        });
    });

    it('should not show tax fields for time expenses even when transaction has tax data', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                taxCode: 'TAX_10',
                taxAmount: 500,
                taxValue: '10%',
                iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.queryByLabelText(fieldLabel('common.tax'))).not.toBeOnTheScreen();
            expect(screen.queryByLabelText(fieldLabel('iou.taxAmount'))).not.toBeOnTheScreen();
        });
    });

    it('should show amount and merchant as readonly when report is settled', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData(true);

        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expectReadOnlyRow(amountLabel);
        });

        await waitFor(() => {
            expectReadOnlyRow(fieldLabel('common.merchant'));
            expect(screen.queryByDisplayValue('Coffee Shop')).not.toBeOnTheScreen();
        });
    });

    it('should show amount, merchant and date as editable for the submitter when a submitted report has not been forwarded', async () => {
        const approverAccountID = 999;
        const approverEmail = 'approver@test.com';
        const corporatePolicy = {
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {[currentUserEmail]: {email: currentUserEmail, role: CONST.POLICY.ROLE.USER, submitsTo: approverEmail}},
        };
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[approverAccountID]: {accountID: approverAccountID, login: approverEmail, displayName: 'Approver'}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, corporatePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
                managerID: approverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
                submitted: {...LHNTestUtils.getFakeReportAction(), reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-04-21 17:00:00'},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, corporatePolicy);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expectEditableAmountInput();
            expect(screen.getByDisplayValue('Coffee Shop')).toBeOnTheScreen();
            expect(screen.getByDisplayValue('2025-06-01')).toBeOnTheScreen();
        });
    });

    it('should show amount, merchant and date as readonly for the submitter after the report was forwarded since the last submit', async () => {
        const approverAccountID = 999;
        const approverEmail = 'approver@test.com';
        const corporatePolicy = {
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {[currentUserEmail]: {email: currentUserEmail, role: CONST.POLICY.ROLE.USER, submitsTo: approverEmail}},
        };
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[approverAccountID]: {accountID: approverAccountID, login: approverEmail, displayName: 'Approver'}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, corporatePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
                managerID: approverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            // The report was forwarded after the last submit, so the submitter loses edit access
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
                submitted: {...LHNTestUtils.getFakeReportAction(), reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-04-21 17:00:00'},
                forwarded: {...LHNTestUtils.getFakeReportAction(), reportActionID: 'forwarded', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '2026-04-21 17:10:00'},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, corporatePolicy);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expectReadOnlyRow(amountLabel);
            expectReadOnlyRow(fieldLabel('common.merchant'));
            expectReadOnlyRow(fieldLabel('common.date'));
            expect(screen.queryByDisplayValue('2025-06-01')).not.toBeOnTheScreen();
        });
    });

    it('should append "Non-reimbursable" to the Amount description when the transaction is non-reimbursable in a single-expense report', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {reimbursable: false});
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
        });
    });

    it('should append "Non-reimbursable" to the Amount description when the parent report has multiple expenses', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        // Given a non-reimbursable expense on a report that has another expense
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {reimbursable: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}_sibling`, {
                transactionID: `${transactionID}_sibling`,
                reportID: expenseReportID,
                amount: 2500,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-02',
                merchant: 'Sibling',
                comment: {},
                reimbursable: true,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense details are rendered
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the Amount description flags it as non-reimbursable, the same as in a single-expense report
        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
        });
    });

    it('should append "Reimbursable" to the Amount description when the parent report has multiple expenses', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        // Given a reimbursable expense on a report that has another expense
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {reimbursable: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}_sibling`, {
                transactionID: `${transactionID}_sibling`,
                reportID: expenseReportID,
                amount: 2500,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-02',
                merchant: 'Sibling',
                comment: {},
                reimbursable: false,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense details are rendered
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the Amount description flags it as reimbursable, the same as in a single-expense report
        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.amount.*iou\.reimbursable/i)).toBeOnTheScreen();
            expect(screen.queryByLabelText(/^iou\.amount.*iou\.nonReimbursable/i)).not.toBeOnTheScreen();
        });
    });

    it('should append "Non-reimbursable" immediately when the only other expense is pending deletion', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {reimbursable: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}_sibling`, {
                transactionID: `${transactionID}_sibling`,
                reportID: expenseReportID,
                amount: 2500,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-02',
                merchant: 'Sibling',
                comment: {},
                reimbursable: false,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
        });
    });

    it('shows the tax amount of an editable expense as an input edited in place', async () => {
        // Given an open expense with tax on a workspace that tracks tax
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode: 'TAX_10', taxAmount: 1110});
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense view renders
        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}});
        await waitForBatchedUpdatesWithAct();

        // Then the tax amount is an input holding the saved amount, instead of a row that opens its page
        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.taxAmount/).props.value).toBe('11.10');
        });
    });

    it('appends "Converted" to the Tax amount description for a foreign-currency taxed expense', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {currency: CONST.CURRENCY.USD});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                currency: 'UZS',
                convertedAmount: 27410265,
                taxCode: 'TAX_10',
                taxAmount: 1110,
                convertedTaxAmount: 1332281,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(/^iou\.taxAmount.*common\.converted/i)).toBeOnTheScreen();
        });
    });

    it('hides stale conversions during an offline amount edit under pending ancestor feedback', async () => {
        // Given a foreign-currency expense edited offline and moved between reports with the same currency
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {currency: CONST.CURRENCY.USD});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                currency: 'UZS',
                modifiedAmount: 10000,
                convertedAmount: 27410265,
                taxCode: 'TAX_10',
                taxAmount: 1110,
                convertedTaxAmount: 1332281,
                pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
        });

        // When the details render, opacity ownership must not make the previous conversion valid
        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}}, false, true);
        await waitForBatchedUpdatesWithAct();

        // Then both fields remain visible without their stale conversions
        expect(screen.getByLabelText(amountLabel)).toBeOnTheScreen();
        expect(screen.getByLabelText(/^iou\.taxAmount/)).toBeOnTheScreen();
        expect(screen.queryByText(/^common\.converted /)).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(/^iou\.taxAmount.*common\.converted/i)).not.toBeOnTheScreen();

        // When the amount update settles with refreshed conversions while the report move is still pending
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                convertedAmount: 54820530,
                convertedTaxAmount: 2664562,
                pendingFields: {amount: null},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then the conversion hints return even if an ancestor still handles pending opacity
        expect(screen.getByText(/^common\.converted /)).toBeOnTheScreen();
        expect(screen.getByLabelText(/^iou\.taxAmount.*common\.converted/i)).toBeOnTheScreen();
    });

    it('does NOT append "Converted" to the Tax amount description when the converted tax is zero (tax exempt)', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {currency: CONST.CURRENCY.USD});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                currency: 'UZS',
                convertedAmount: 27410265,
                taxCode: 'TAX_EXEMPT',
                taxAmount: 0,
                convertedTaxAmount: 0,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('iou.taxAmount'))).toBeOnTheScreen();
            expect(screen.queryByLabelText(/^iou\.taxAmount.*common\.converted/i)).not.toBeOnTheScreen();
        });
    });

    it('does NOT append "Converted" to the Tax amount description when the expense currency matches the report currency', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {currency: CONST.CURRENCY.USD});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                currency: CONST.CURRENCY.USD,
                convertedAmount: 27410265,
                taxCode: 'TAX_10',
                taxAmount: 1110,
                convertedTaxAmount: 1332281,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {tax: {trackingEnabled: true}});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('iou.taxAmount'))).toBeOnTheScreen();
            expect(screen.queryByLabelText(/^iou\.taxAmount.*common\.converted/i)).not.toBeOnTheScreen();
        });
    });

    it('shows the vendor row on QBO without the vendorMatching beta because QBO (R1) is generally available', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'v-1', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: [{id: 'v-1', name: 'Acme Co', currency: CONST.CURRENCY.USD, email: 'acme@example.com'}]},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.vendor'))).toHaveTextContent(/Acme Co/);
        });
    });

    it('hides the vendor row on a non-reimbursable self-DM expense even when the fallback workspace has QBO vendor matching', async () => {
        // Given a non-reimbursable self-DM (tracked) expense and a fallback workspace with QBO vendor matching enabled
        const selfDMReportID = 'self_dm_mrv_vendor';
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: selfDMReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                ownerAccountID: 1,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, {
                [parentReportActionID]: {
                    ...LHNTestUtils.getFakeReportAction(),
                    reportActionID: parentReportActionID,
                    reportID: selfDMReportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 1,
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                        IOUTransactionID: transactionID,
                        amount: 5000,
                        currency: CONST.CURRENCY.USD,
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                reimbursable: false,
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, policyID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: true,
                        },
                        data: {vendors: [{id: 'v-1', name: 'Acme Co', currency: CONST.CURRENCY.USD, email: 'acme@example.com'}]},
                    },
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the self-DM expense renders in MoneyRequestView
        render(
            <ComposeProviders components={[OnyxListItemProvider]}>
                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                    <MoneyRequestView
                        transactionThreadReport={threadReport}
                        parentReportID={selfDMReportID}
                        expensePolicy={undefined}
                    />
                </ScreenWrapperStatusContext.Provider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the Vendor field is hidden because self-DM expenses do not belong to a workspace
        expect(screen.queryByLabelText(fieldLabel('common.vendor'))).not.toBeOnTheScreen();
    });

    it('shows the vendor row on Sage Intacct without the vendorMatching beta because Intacct (R2) is generally available', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'iv-1', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                    config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}},
                    data: {vendors: [{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}]},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        // Intacct keeps the "Vendor" label and shows the vendor's display name, which Intacct stores in `value`.
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.vendor'))).toHaveTextContent(/Acme Intacct/);
        });
    });

    it('shows the vendor row on Xero without the vendorMatching beta because Xero (R3) is generally available', async () => {
        // Given a non-reimbursable expense whose vendor is one of the synced Xero contacts
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'xc1', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense renders on a configured Xero workspace without the vendorMatching beta
        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                    config: {isConfigured: true},
                    data: {contacts: {xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}}},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        // Then the row is shown with the Vendor label used for every integration and the contact name, because Xero does not depend on the beta
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.vendor'))).toHaveTextContent(/Acme Xero/);
        });
    });

    it.each([
        {isBetaEnabled: false, reimbursable: false, reportType: CONST.REPORT.TYPE.EXPENSE, readonly: false, shouldShowVendor: true},
        {isBetaEnabled: true, reimbursable: false, reportType: CONST.REPORT.TYPE.EXPENSE, readonly: false, shouldShowVendor: true},
        {isBetaEnabled: false, reimbursable: true, reportType: CONST.REPORT.TYPE.EXPENSE, readonly: false, shouldShowVendor: true},
        {isBetaEnabled: false, reimbursable: false, reportType: CONST.REPORT.TYPE.INVOICE, readonly: false, shouldShowVendor: false},
        {isBetaEnabled: false, reimbursable: false, reportType: CONST.REPORT.TYPE.EXPENSE, readonly: true, shouldShowVendor: true},
    ])('preserves Campfire vendor field eligibility for %j', async ({isBetaEnabled, reimbursable, reportType, readonly, shouldShowVendor}) => {
        // Given an expense with a synced Campfire vendor and the selected expense and access restrictions
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        await setupTestData();
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, isBetaEnabled ? [CONST.BETAS.VENDOR_MATCHING] : []);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {type: reportType});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable,
                comment: {vendor: {externalID: 'campfire-vendor', wasManuallySet: false}},
            });
        });

        // When the expense renders on a configured Campfire workspace
        renderMoneyRequestView(
            threadReport,
            {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {isConfigured: true},
                        data: {vendors: [{id: 'campfire-vendor', name: 'Campfire Supplies', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR}]},
                    },
                },
            },
            readonly,
        );
        await waitForBatchedUpdatesWithAct();

        // Then beta enrollment does not bypass the expense eligibility or editing restrictions
        if (!shouldShowVendor) {
            expect(screen.queryByLabelText(fieldLabel('common.vendor'))).not.toBeOnTheScreen();
            return;
        }
        expect(screen.getByLabelText(fieldLabel('common.vendor'))).toHaveTextContent(/Campfire Supplies/);
        if (readonly) {
            expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: fieldLabel('common.vendor')})).not.toBeOnTheScreen();
        } else {
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: fieldLabel('common.vendor')})).toBeOnTheScreen();
        }
    });

    it('shows the vendor row on Business Central without the vendorMatching beta', async () => {
        // Given a non-reimbursable expense whose vendor is one of the synced Business Central vendors
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'bc-1', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense renders on a configured Business Central workspace without the vendorMatching beta
        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                    config: {isConfigured: true},
                    data: {
                        vendors: [
                            {
                                id: 'bc-1',
                                number: 'V00010',
                                name: 'Contoso Supplies',
                                email: 'ap@contoso.com',
                                blocked: CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.NONE,
                                expensifyVendorId: '',
                                lastModifiedDateTime: '',
                            },
                        ],
                    },
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        // Then the matched Business Central vendor is visible without the beta
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.vendor'))).toHaveTextContent(/Contoso Supplies/);
        });
    });

    it('falls back to the vendor externalID when the assigned vendor is missing from every connection', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'stale-vendor-id', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: []},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            const vendorTitle = screen.getByLabelText(fieldLabel('common.vendor'));
            expect(vendorTitle).toHaveTextContent(/stale-vendor-id/);
            expect(vendorTitle).not.toHaveTextContent(/violations\.inactiveVendor/);
        });
    });

    it('shows the persisted vendor name over the externalID when the vendor is missing from every connection', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                // The vendor is gone from every synced list (e.g. it went inactive in Intacct), but its
                // display name was persisted on the transaction at match/assign time, so the title must
                // render the name — not the raw externalID.
                comment: {vendor: {externalID: 'stale-vendor-id', name: 'Amazon', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: []},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            const vendorTitle = screen.getByLabelText(fieldLabel('common.vendor'));
            expect(vendorTitle).toHaveTextContent(/Amazon/);
            expect(vendorTitle).not.toHaveTextContent(/stale-vendor-id/);
        });
    });

    it('falls back to the vendor externalID before the synced vendor list has loaded', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'still-valid-vendor-id', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            const vendorTitle = screen.getByLabelText(fieldLabel('common.vendor'));
            expect(vendorTitle).toHaveTextContent(/still-valid-vendor-id/);
            expect(vendorTitle).not.toHaveTextContent(/violations\.inactiveVendor/);
        });
    });

    it("shows the vendor's name from a secondary connection when the active integration's list dropped it", async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: 'stale-vendor-id', wasManuallySet: false}},
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: []},
                },
                [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                    data: {vendors: [{id: 'stale-vendor-id', value: 'Stale Intacct Vendor', name: 'stale-code'}]},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            const vendorTitle = screen.getByLabelText(fieldLabel('common.vendor'));
            expect(vendorTitle).toHaveTextContent(/Stale Intacct Vendor/);
            expect(vendorTitle).not.toHaveTextContent(/violations\.inactiveVendor/);
        });
    });

    it('shows the vendor-field error when assigned vendor is disabled in policyVendors', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        const disabledVendorID = 'disabled-vendor-id';

        await setupTestData();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, {
                [disabledVendorID]: {
                    externalID: disabledVendorID,
                    name: 'Disabled Vendor',
                    enabled: false,
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                comment: {vendor: {externalID: disabledVendorID, wasManuallySet: false}},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {
                    name: CONST.VIOLATIONS.INACTIVE_VENDOR,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ]);
        });
        await waitForBatchedUpdatesWithAct();

        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: [{id: disabledVendorID, name: 'Disabled Vendor', currency: 'USD', email: 'vendor@example.com'}]},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByRole('alert')).toHaveTextContent('violations.inactiveVendor.');
        });
    });

    it('shows and dismisses transaction vendor errorFields on a non-reimbursable expense', async () => {
        // Given a non-reimbursable expense on a Sage Intacct credit card workspace with a vendor creation rejection in errorFields.vendor
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        const rejectionMessage = 'We couldn\'t create "Acme Supply" in Sage Intacct: Turn on automatic vendor numbering in Sage Intacct to create vendors from Expensify.';
        const errorKey = '1700000000000000';

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reimbursable: false,
                errorFields: {
                    vendor: {
                        [errorKey]: rejectionMessage,
                    },
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When MoneyRequestView renders
        renderMoneyRequestView(threadReport, {
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                    config: {
                        export: {
                            nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                        },
                    },
                    data: {vendors: []},
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        // Then the vendor rejection message is visible
        await waitFor(() => {
            expect(screen.getByText(rejectionMessage)).toBeOnTheScreen();
        });

        // When the user dismisses the error
        const mergeSpy = jest.spyOn(Onyx, 'merge');
        fireEvent.press(screen.getByLabelText('common.dismiss'));
        await waitForBatchedUpdatesWithAct();

        // Then the error disappears and transaction errorFields.vendor is cleared in Onyx
        await waitFor(() => {
            expect(screen.queryByText(rejectionMessage)).not.toBeOnTheScreen();
        });
        expect(mergeSpy).toHaveBeenCalledWith(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
            errorFields: {
                vendor: null,
            },
        });
        mergeSpy.mockRestore();
    });

    describe('commuter exclusion in the Distance field', () => {
        const selfDMReportID = 'self_dm_mrv_123';
        // `translate` is mocked to return the key, so the commuter description is the plain distance label plus the "Original" key
        const commuterDistanceDescription = `common.distance ${CONST.DOT_SEPARATOR} distance.commuterExclusion.original`;
        const distanceTransactionUpdate = {
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            merchant: '3.00 mi @ $0.67 / mi',
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    quantity: 4,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    reimbursableDistance: 3,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                },
            },
        };

        it('shows the original distance and removed commuter miles on a workspace expense', async () => {
            const threadReport = {
                ...LHNTestUtils.getFakeReport(),
                parentReportID: expenseReportID,
                parentReportActionID,
            };

            await setupTestData();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, distanceTransactionUpdate);
            });
            await waitForBatchedUpdatesWithAct();

            renderMoneyRequestView(threadReport);
            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText(fieldLabel(commuterDistanceDescription))).toBeOnTheScreen();
            });
        });

        it('does not show the commuter exclusion on a self-DM expense that carries the fields', async () => {
            const threadReport = {
                ...LHNTestUtils.getFakeReport(),
                parentReportID: selfDMReportID,
                parentReportActionID,
            };

            await setupTestData();
            await act(async () => {
                // The expense lives in the self-DM, so it has no workspace report backing it
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                    reportID: selfDMReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                    ownerAccountID: currentUserAccountID,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, {
                    [parentReportActionID]: {
                        ...LHNTestUtils.getFakeReportAction(),
                        reportActionID: parentReportActionID,
                        reportID: selfDMReportID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: currentUserAccountID,
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                            IOUTransactionID: transactionID,
                            amount: 5000,
                            currency: CONST.CURRENCY.USD,
                        },
                    },
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...distanceTransactionUpdate, reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <ComposeProviders components={[OnyxListItemProvider]}>
                    <MoneyRequestView
                        transactionThreadReport={threadReport}
                        parentReportID={selfDMReportID}
                        expensePolicy={undefined}
                    />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText(fieldLabel('common.distance'))).toBeOnTheScreen();
            });
            expect(screen.queryByLabelText(fieldLabel(commuterDistanceDescription))).not.toBeOnTheScreen();
        });
    });

    it('shows the odometer readings under the Distance field of an odometer expense', async () => {
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };

        // Given an odometer expense, whose readings are only in the merchant that the distance fields replace
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
                merchant: '10.00 mi @ $0.67 / mi (odometer start: 148470, odometer end: 148480)',
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, quantity: 10, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    odometerStart: 148470,
                    odometerEnd: 148480,
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the expense is rendered
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();

        // Then the readings show under the Distance field, which `translate` mocks as the key
        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.distance'))).toBeOnTheScreen();
        });
        expect(screen.getByText('distance.odometer.startAndEndReadings')).toBeOnTheScreen();
    });

    describe('reservation nights hint under the Category field', () => {
        // `translate` is mocked to return the key, so the hint renders as its translation key
        const reservationNightsHint = 'common.reservationNightsWithNightlyRate';

        const renderWithReservationDates = async (hotelReservationStartDate: string, hotelReservationEndDate: string) => {
            const threadReport = {
                ...LHNTestUtils.getFakeReport(),
                parentReportID: expenseReportID,
                parentReportActionID,
            };

            await setupTestData();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {
                    Travel: {name: 'Travel', enabled: true},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                    category: 'Travel',
                    receipt: {hotelReservationStartDate, hotelReservationEndDate},
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderMoneyRequestView(threadReport, {areCategoriesEnabled: true});
            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText(fieldLabel('common.category'))).toBeOnTheScreen();
            });
        };

        it('shows the nights and nightly rate for a multi-night reservation', async () => {
            // Given an expense whose SmartScanned reservation spans three nights
            // When the expense is rendered
            await renderWithReservationDates('2026-10-01', '2026-10-04');

            // Then the hint explains the per-night evaluation used by the category limit check
            expect(screen.getByText(reservationNightsHint)).toBeOnTheScreen();
        });

        it('does not show the hint for a single-night reservation', async () => {
            // Given an expense whose reservation is a single night, which the design says should show nothing
            // When the expense is rendered
            await renderWithReservationDates('2026-10-01', '2026-10-02');

            // Then no nightly hint is shown
            expect(screen.queryByText(reservationNightsHint)).not.toBeOnTheScreen();
        });
    });
});
