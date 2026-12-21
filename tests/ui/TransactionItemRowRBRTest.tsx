import {render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PinnedColumnsContext} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchColumnType} from '@components/Search/types';
import TextWithTooltip from '@components/TextWithTooltip';
import TransactionItemRow from '@components/TransactionItemRow';
import TransactionItemRowRBR from '@components/TransactionItemRow/TransactionItemRowRBR';
import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, TransactionViolations} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';
import {StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Navigation/Navigation');
jest.mock('@hooks/useAnimatedHighlightStyle');

// Renders the real component, so the tests can also check which text its tooltip gets.
jest.mock('@components/TextWithTooltip', () => {
    const {default: ActualTextWithTooltip} = jest.requireActual<{default: typeof TextWithTooltip}>('@components/TextWithTooltip');
    return jest.fn(ActualTextWithTooltip);
});

// Jest resolves the native pass-through, so the web group, which draws the pinned columns' divider, is loaded by its file name.
jest.mock('@components/Search/PinnedGroup', () => jest.requireActual<Record<string, unknown>>('@components/Search/PinnedGroup/index.tsx'));

const MOCK_TRANSACTION_ID = '1';
const MOCK_REPORT_ID = '1';

// Default props for TransactionItemRow component
const defaultProps = {
    shouldUseNarrowLayout: false,
    isSelected: false,
    shouldShowTooltip: false,
    dateColumnSize: CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
    amountColumnSize: CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
    taxAmountColumnSize: CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
    onCheckboxPress: jest.fn(),
    shouldShowCheckbox: false,
    checkboxSentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
    columns: Object.values(CONST.SEARCH.TABLE_COLUMNS) as SearchColumnType[],
    onButtonPress: jest.fn(),
    isParentHovered: false,
};

// Helper function to render TransactionItemRow with providers
const renderTransactionItemRow = (transactionItem: TransactionWithOptionalSearchFields, reportActions?: ReportAction[], extraProviders: Array<React.ComponentType<ChildrenProps>> = []) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider, ...extraProviders]}>
            <TransactionItemRow
                transactionItem={transactionItem}
                violations={transactionItem.violations}
                report={transactionItem.report}
                policy={transactionItem.policy}
                reportActions={reportActions}
                {...defaultProps}
            />
        </ComposeProviders>,
    );
};

// Helper function to create base transaction
const createBaseTransaction = (overrides = {}) => ({
    ...createRandomTransaction(1),
    pendingAction: null,
    transactionID: MOCK_TRANSACTION_ID,
    reportID: MOCK_REPORT_ID,
    ...overrides,
});

// Helper function to create base report action
const createBaseReportAction = (id: number, overrides = {}) => ({
    ...createRandomReportAction(id),
    pendingAction: null,
    ...overrides,
});

// Helper function to create IOU report action
const createIOUReportAction = () =>
    createBaseReportAction(1, {
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        reportID: MOCK_REPORT_ID,
        childReportID: MOCK_REPORT_ID,
        originalMessage: {
            amount: -100,
            currency: 'USD',
            comment: '',
            IOUTransactionID: MOCK_TRANSACTION_ID,
        },
    });

// Helper function to create error report action
const createErrorReportAction = () =>
    createBaseReportAction(2, {
        errors: {
            ERROR: 'Unexpected error posting the comment. Please try again later.',
        },
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    });

const RIGHT_PINNED_MERCHANT = {left: [], right: [CONST.SEARCH.TABLE_COLUMNS.MERCHANT]};

/** A list that scrolls both ways with Merchant pinned right, where rows hold a right group. */
function RightPinnedTableProvider({children}: ChildrenProps) {
    return (
        <ListScrollAxesContext.Provider value>
            <PinnedColumnsContext.Provider value={RIGHT_PINNED_MERCHANT}>{children}</PinnedColumnsContext.Provider>
        </ListScrollAxesContext.Provider>
    );
}

describe('TransactionItemRowRBR', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        return Onyx.clear([ONYXKEYS.NVP_PREFERRED_LOCALE]).then(waitForBatchedUpdates);
    });

    it('should display RBR message for transaction with single violation', async () => {
        // Given a transaction with a single violation
        const mockViolations: TransactionViolations = [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ];
        const mockTransaction = createBaseTransaction({violations: mockViolations});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);

        // When rendering the transaction item row
        renderTransactionItemRow(mockTransaction);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed
        expect(screen.getByText('Missing category.')).toBeOnTheScreen();
    });

    it('should default reimbursable to Yes when field is missing', async () => {
        const mockTransaction = createBaseTransaction({reimbursable: undefined, billable: false});

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <TransactionItemRow
                    transactionItem={mockTransaction}
                    violations={undefined}
                    {...defaultProps}
                    columns={[CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE]}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();

        expect(screen.getByText('Yes')).toBeOnTheScreen();
        expect(screen.queryByText('No')).not.toBeOnTheScreen();
    });

    it('should display RBR message for transaction with multiple violations', async () => {
        // Given a transaction with two violations
        const mockViolations: TransactionViolations = [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
            {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ];
        const mockTransaction = createBaseTransaction({violations: mockViolations});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);

        // When rendering the transaction item row
        renderTransactionItemRow(mockTransaction);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed with both violations
        expect(screen.getByText('Missing category. Potential duplicate.')).toBeOnTheScreen();
    });

    it('should display RBR message for transaction with violations, and missing merchant error', async () => {
        // Given a transaction with violations, errors, and missing merchant errors
        const mockViolations: TransactionViolations = [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ];
        const mockReport = {
            ...createRandomReport(1, undefined),
            pendingAction: null,
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const mockTransaction = createBaseTransaction({
            violations: mockViolations,
            report: mockReport,
            modifiedMerchant: '',
            merchant: '',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT_ID}`, mockReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);

        // When rendering the transaction item row
        renderTransactionItemRow(mockTransaction);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed with missing merchant error and violations
        expect(screen.getByText('Missing merchant. Missing category.')).toBeOnTheScreen();
    });

    it('should display RBR message for transaction with missing merchant error', async () => {
        // Given a transaction with a missing merchant error
        const mockReport = {
            ...createRandomReport(1, undefined),
            pendingAction: null,
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const mockTransaction = createBaseTransaction({
            report: mockReport,
            modifiedMerchant: '',
            merchant: '',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT_ID}`, mockReport);

        // When rendering the transaction item row
        renderTransactionItemRow(mockTransaction);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed with missing merchant error
        expect(screen.getByText('Missing merchant.')).toBeOnTheScreen();
    });

    it('should not display RBR message for transaction with no violations or errors', async () => {
        // Given a transaction with no violations or errors
        const mockTransaction = createBaseTransaction({violations: []});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, []);

        // When rendering the transaction item row
        renderTransactionItemRow(mockTransaction);
        await waitForBatchedUpdates();

        // Then the RBR message should not be displayed
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('should not render RBR via the early-return path for a clean row when the thread report ID is known', async () => {
        // Given a clean transaction whose IOU action exposes a transaction thread report ID with no thread errors
        const mockTransaction = createBaseTransaction({violations: []});
        const mockReportActionIOU = createIOUReportAction();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, []);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_TRANSACTION_ID}`, {
            [mockReportActionIOU.reportActionID]: mockReportActionIOU,
        });

        // When rendering the transaction item row with reportActions (early-return guard enabled)
        renderTransactionItemRow(mockTransaction, [mockReportActionIOU]);
        await waitForBatchedUpdates();

        // Then the RBR should not be displayed (the wrapper short-circuits to null without mounting the inner component)
        expect(screen.queryByTestId('TransactionItemRowRBR')).not.toBeOnTheScreen();
    });

    it('should still render RBR for a row whose only error lives in the transaction thread', async () => {
        // Given a transaction with no violations/errors of its own, but an errored action in its transaction thread
        const mockTransaction = createBaseTransaction({violations: []});
        const mockReportActionIOU = createIOUReportAction();
        const mockReportActionErrors = createErrorReportAction();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, []);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_TRANSACTION_ID}`, {
            [mockReportActionIOU.reportActionID]: mockReportActionIOU,
            [mockReportActionErrors.reportActionID]: mockReportActionErrors,
        });

        // When rendering the transaction item row with reportActions (early-return guard enabled)
        renderTransactionItemRow(mockTransaction, [mockReportActionIOU, mockReportActionErrors]);
        await waitForBatchedUpdates();

        // Then the early-return is skipped and the thread error message is displayed
        expect(screen.getByText('Unexpected error posting the comment. Please try again later.')).toBeOnTheScreen();
    });

    it('should display RBR message for transaction with report action errors', async () => {
        // Given a transaction with report action errors
        const mockTransaction = createBaseTransaction();
        const mockReportActionIOU = createIOUReportAction();
        const mockReportActionErrors = createErrorReportAction();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_TRANSACTION_ID}`, {
            [mockReportActionIOU.reportActionID]: mockReportActionIOU,
            [mockReportActionErrors.reportActionID]: mockReportActionErrors,
        });

        // When rendering the transaction item row (reportActions passed to enable early-return guard to detect thread errors)
        renderTransactionItemRow(mockTransaction, [mockReportActionIOU, mockReportActionErrors]);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed for report action errors
        expect(screen.getByText('Unexpected error posting the comment. Please try again later.')).toBeOnTheScreen();
    });

    it('should display RBR message for transaction with both violations and errors', async () => {
        // Given a transaction with violations and report action errors
        const mockViolations: TransactionViolations = [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ];
        const mockTransaction = createBaseTransaction({violations: mockViolations});
        const mockReportActionIOU = createIOUReportAction();
        const mockReportActionErrors = createErrorReportAction();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_TRANSACTION_ID}`, {
            [mockReportActionIOU.reportActionID]: mockReportActionIOU,
            [mockReportActionErrors.reportActionID]: mockReportActionErrors,
        });

        // When rendering the transaction item row (reportActions passed to enable early-return guard to detect thread errors)
        renderTransactionItemRow(mockTransaction, [mockReportActionIOU, mockReportActionErrors]);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed with both report action errors and violations
        expect(screen.getByText('Unexpected error posting the comment. Please try again later. Missing category.')).toBeOnTheScreen();
    });

    it('should not display tax columns for time expense transactions', async () => {
        const mockTimeTransaction = createBaseTransaction({
            iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
            taxAmount: 1000,
            taxCode: 'TAX_CODE_1',
            taxValue: '10%',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTimeTransaction);

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <TransactionItemRow
                    transactionItem={mockTimeTransaction}
                    violations={undefined}
                    {...defaultProps}
                    columns={[CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT]}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();

        expect(screen.queryByText('10%')).not.toBeOnTheScreen();
        expect(screen.queryByText('$10.00')).not.toBeOnTheScreen();
    });

    it('should display RBR message for transaction with violations, errors, and missing merchant error', async () => {
        // Given a transaction with violations, errors, and missing merchant error
        const mockViolations: TransactionViolations = [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ];
        const mockReport = {
            ...createRandomReport(1, undefined),
            pendingAction: null,
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const mockTransaction = createBaseTransaction({
            violations: mockViolations,
            report: mockReport,
            modifiedMerchant: '',
            merchant: '',
        });
        const mockReportActionIOU = createIOUReportAction();
        const mockReportActionErrors = createErrorReportAction();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT_ID}`, mockReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_TRANSACTION_ID}`, {
            [mockReportActionIOU.reportActionID]: mockReportActionIOU,
            [mockReportActionErrors.reportActionID]: mockReportActionErrors,
        });

        // When rendering the transaction item row (reportActions passed to enable early-return guard to detect thread errors)
        renderTransactionItemRow(mockTransaction, [mockReportActionIOU, mockReportActionErrors]);
        await waitForBatchedUpdates();

        // Then the RBR message should be displayed with transaction errors, missing merchant error, and violations
        expect(screen.getByText('Unexpected error posting the comment. Please try again later. Missing merchant. Missing category.')).toBeOnTheScreen();
    });

    it("ends the error line with the right group's edge while right pins hold, and adds no empty line to a row without errors", async () => {
        // Given a table with a right pin, and a row with a violation
        const mockViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
        const mockTransaction = createBaseTransaction({violations: mockViolations});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION_ID}`, mockTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, mockViolations);
        renderTransactionItemRow(mockTransaction, undefined, [RightPinnedTableProvider]);
        await waitForBatchedUpdates();
        // The strip is hidden from screen readers, so the query has to include hidden elements.
        const hasEndWithMessage = !!screen.queryByTestId('TransactionItemRowRBRPinnedEnd', {includeHiddenElements: true});
        screen.unmount();

        // When a row without violations renders in the same table
        const cleanTransaction = createBaseTransaction({violations: []});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION_ID}`, []);
        renderTransactionItemRow(cleanTransaction, undefined, [RightPinnedTableProvider]);
        await waitForBatchedUpdates();

        // Then only the line with a message ends with the group's edge, so a clean row keeps its height
        expect(hasEndWithMessage).toBe(true);
        expect(screen.queryByTestId('TransactionItemRowRBRPinnedEnd', {includeHiddenElements: true})).not.toBeOnTheScreen();
    });

    it('gives a plain error line its full text as the tooltip, so a line cut short still shows all of it on hover', async () => {
        // Given a transaction whose error line has no links
        const mockViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
        const mockTransaction = createBaseTransaction({violations: mockViolations});

        // When the error line renders
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <TransactionItemRowRBR
                    transaction={mockTransaction}
                    violations={mockViolations}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();

        // Then the line asks for a tooltip with its whole message, because pinned columns cut it to their width
        expect(screen.getByText('Missing category.')).toBeOnTheScreen();
        expect(TextWithTooltip).toHaveBeenCalledWith(expect.objectContaining({text: 'Missing category.', shouldShowTooltip: true}), undefined);
    });

    it('gives an error line with a link its text without markup as the tooltip and keeps the link in the line', async () => {
        // Given an error line with a link, which renders through the <rbr> HTML renderer instead of plain text
        const mockTransaction = createBaseTransaction();
        const missingFieldError = 'Bank connection broken. <a href="https://example.com">Reconnect to match receipt</a>';

        // When the error line renders
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <TransactionItemRowRBR
                    transaction={mockTransaction}
                    missingFieldError={missingFieldError}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();

        // Then the tooltip gets the readable text, since a tooltip can't hold the link, and the link still renders in the line
        expect(TextWithTooltip).toHaveBeenCalledWith(expect.objectContaining({text: 'Bank connection broken. Reconnect to match receipt.', shouldShowTooltip: true}), undefined);
        expect(screen.getByText('Reconnect to match receipt')).toBeOnTheScreen();
    });

    it("keeps the pinned columns' divider and the error line's border visible on a selected row", async () => {
        // Given a transaction with an error line and Date pinned left, where the default border has the selected row's background color (#109362)
        const theme = renderHook(() => useTheme()).result.current;
        const mockViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
        const mockTransaction = createBaseTransaction({violations: mockViolations});

        // When the row renders selected while pins hold
        render(
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [CONST.SEARCH.TABLE_COLUMNS.DATE], right: []}}>
                    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                        <TransactionItemRow
                            transactionItem={mockTransaction}
                            violations={mockViolations}
                            {...defaultProps}
                            isSelected
                        />
                    </ComposeProviders>
                </PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>,
        );
        await waitForBatchedUpdates();

        // Then the divider and the error line's border both switch to the selected border color, so they don't blend into the background
        const rightBorderStyles = screen
            .UNSAFE_queryAllByType(View)
            .map((view): unknown => StyleSheet.flatten(view.props.style))
            .filter((style) => typeof style === 'object' && style !== null && 'borderRightWidth' in style);
        expect(rightBorderStyles).toEqual([expect.objectContaining({borderColor: theme.borderSelected}), expect.objectContaining({borderColor: theme.borderSelected})]);
    });

    it("keeps the right group's divider and the border of the error line's end visible on a selected row", async () => {
        // Given a transaction with an error line and Merchant pinned right, where the default border has the selected row's background color
        const theme = renderHook(() => useTheme()).result.current;
        const mockViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
        const mockTransaction = createBaseTransaction({violations: mockViolations});

        // When the row renders selected while right pins hold
        render(
            <RightPinnedTableProvider>
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <TransactionItemRow
                        transactionItem={mockTransaction}
                        violations={mockViolations}
                        {...defaultProps}
                        isSelected
                    />
                </ComposeProviders>
            </RightPinnedTableProvider>,
        );
        await waitForBatchedUpdates();

        // Then the divider and the border of the error line's end both switch to the selected border color, so they don't blend into the background
        const leftBorderStyles = screen
            .UNSAFE_queryAllByType(View)
            .map((view): unknown => StyleSheet.flatten(view.props.style))
            .filter((style) => typeof style === 'object' && style !== null && 'borderLeftWidth' in style);
        expect(leftBorderStyles).toEqual([expect.objectContaining({borderColor: theme.borderSelected}), expect.objectContaining({borderColor: theme.borderSelected})]);
    });

    it("keeps a column gap between a cut error line and the right group's edge that ends it", async () => {
        // Given a row with an error line in a table with a right pin, where a long line is cut at the strip that carries the group's edge
        const mockViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
        const mockTransaction = createBaseTransaction({violations: mockViolations});

        // When the row renders
        renderTransactionItemRow(mockTransaction, undefined, [RightPinnedTableProvider]);
        await waitForBatchedUpdates();

        // Then the line and the strip sit a column gap apart, so the ellipsis of a cut line doesn't touch the group's border
        const strip = screen.getByTestId('TransactionItemRowRBRPinnedEnd', {includeHiddenElements: true});
        // A host View and the component that renders it carry the same props, so the row around the strip is its first ancestor without its testID.
        let lineRow = strip.parent;
        while (lineRow && lineRow.props.testID === strip.props.testID) {
            lineRow = lineRow.parent;
        }
        expect(StyleSheet.flatten(lineRow?.props.style)).toMatchObject({flexDirection: 'row', gap: variables.searchTableColumnGap});
    });
});
