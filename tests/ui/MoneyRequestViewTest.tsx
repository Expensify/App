import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useThemeStyles from '@hooks/useThemeStyles';

import Clipboard from '@libs/Clipboard';
import type * as DeviceCapabilities from '@libs/DeviceCapabilities';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Transaction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type {StyleProp, TextStyle} from 'react-native';
import type {PartialDeep} from 'type-fest';

import escapeRegExp from 'lodash/escapeRegExp';
import React from 'react';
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

type MockMenuItemWithTopDescriptionProps = {
    description?: string;
    title?: string;
    interactive?: boolean;
    descriptionTextStyle?: StyleProp<TextStyle>;
    errorText?: string;
    brickRoadIndicator?: string;
};

const mockMenuItemWithTopDescription = jest.fn(({description, title, interactive, errorText, brickRoadIndicator}: MockMenuItemWithTopDescriptionProps) => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string; children?: React.ReactNode}>>>('react-native');

    return (
        <>
            <RN.View testID={`menu-item-${description}`}>
                <RN.Text>{interactive ? 'editable' : 'readonly'}</RN.Text>
            </RN.View>
            {title !== undefined && (
                <RN.View testID={`menu-item-title-${description}`}>
                    <RN.Text>{title}</RN.Text>
                </RN.View>
            )}
            {errorText !== undefined && (
                <RN.View testID={`menu-item-error-${description}`}>
                    <RN.Text>{errorText}</RN.Text>
                </RN.View>
            )}
            {brickRoadIndicator !== undefined && (
                <RN.View testID={`menu-item-indicator-${description}`}>
                    <RN.Text>{brickRoadIndicator}</RN.Text>
                </RN.View>
            )}
        </>
    );
});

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

// Mock MenuItemWithTopDescription to expose interactive state via text and title via a sibling testID.
// Title lives in a sibling element so existing toHaveTextContent('editable'|'readonly') assertions on
// the menu-item testID stay strict-equal — they don't pick up the title text.
jest.mock('@components/MenuItemWithTopDescription', () => {
    return (props: MockMenuItemWithTopDescriptionProps) => mockMenuItemWithTopDescription(props);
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

/** Matches the accessibility label a compound field row builds from its name, followed by its value when it has one */
const fieldLabel = (name: string) => new RegExp(`^${escapeRegExp(name)}(,|$)`);

const currentUserAccountID = 10;
const currentUserEmail = 'test@test.com';
const policyID = 'policy_mrv_test';
const expenseReportID = 'expense_mrv_123';
const parentReportActionID = 'parent_action_mrv';
const transactionID = 'txn_mrv_test';
const GL_CODE_FIELD = 'GL Code';

const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, shouldUseNarrowLayoutOnWideRHP: false, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};
let renderedThemeStyles: ReturnType<typeof useThemeStyles> | undefined;

function ThemeStylesObserver() {
    const styles = useThemeStyles();

    React.useEffect(() => {
        renderedThemeStyles = styles;
    }, [styles]);

    return null;
}

const renderMoneyRequestView = (threadReport: ReturnType<typeof LHNTestUtils.getFakeReport>, policy?: PartialDeep<Policy>, readonly = false) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider]}>
            <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                <ThemeStylesObserver />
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
                    shouldShowAnimatedBackground={false}
                    readonly={readonly}
                />
            </ScreenWrapperStatusContext.Provider>
        </ComposeProviders>,
    );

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
        mockMenuItemWithTopDescription.mockClear();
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
        expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('editable');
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
        expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('editable');
        expect(screen.getByTestId(/^menu-item-iou\.amount/)).toHaveTextContent('editable');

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

        // Then both GL codes are shown next to their Category and Tag fields.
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
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE]);
        });
        mockIsHovered = true;

        // When the user opens the expense.
        renderMoneyRequestView(threadReport, attendeePolicy);
        await waitForBatchedUpdatesWithAct();

        // Then both fields show the scan status instead of an amount, and the status cannot be copied.
        const purchaseAmountField = screen.getByLabelText('common.purchaseAmount, iou.receiptStatusTitle');
        const perAttendeeField = screen.getByLabelText('iou.totalPerAttendee, iou.receiptStatusTitle');
        expect(within(purchaseAmountField).queryByLabelText('common.copyToClipboard')).not.toBeOnTheScreen();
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
        expect(screen.getByTestId(/^menu-item-iou\.amount/)).toBeOnTheScreen();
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
            const amountItem = screen.getByTestId(/^menu-item-iou\.amount/);
            expect(amountItem).toBeOnTheScreen();
            expect(amountItem).toHaveTextContent('editable');
        });

        await waitFor(() => {
            expect(screen.getByTestId('menu-item-common.merchant')).toBeOnTheScreen();
            expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('editable');
        });
    });

    it('shows the Category and Tag rows from the report policy when nothing is selected yet', async () => {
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

        renderMoneyRequestView(threadReport, {areCategoriesEnabled: true, areTagsEnabled: true});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.category'))).toBeOnTheScreen();
            expect(screen.getByTestId('menu-item-Location')).toBeOnTheScreen();
        });
    });

    it('preserves word wrapping when expense detail labels are made non-selectable', async () => {
        // Given an expense with all labels affected by the non-selectable text styling
        const threadReport = {
            ...LHNTestUtils.getFakeReport(),
            parentReportID: expenseReportID,
            parentReportActionID,
        };
        const longTagName = 'LongTagNameWithoutSpaces';

        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
                [longTagName]: {name: longTagName, orderWeight: 0, required: false, tags: {Berlin: {name: 'Berlin', enabled: true}}},
            });
        });

        // When the expense details are rendered
        renderMoneyRequestView(threadReport, {areTagsEnabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then each affected description keeps both breakWord and userSelectNone
        await waitFor(() => {
            const renderedRows = mockMenuItemWithTopDescription.mock.calls.map(([props]) => props);
            const affectedRows = [
                renderedRows.find(({description}) => description === longTagName),
                renderedRows.find(({description}) => description?.startsWith('iou.amount')),
                renderedRows.find(({description}) => description === 'common.description'),
                renderedRows.find(({description}) => description === 'common.merchant'),
                renderedRows.find(({description}) => description === 'common.report'),
            ];

            expect(affectedRows).not.toContain(undefined);
            for (const row of affectedRows) {
                expect(row?.descriptionTextStyle).toEqual([renderedThemeStyles?.breakWord, renderedThemeStyles?.userSelectNone]);
            }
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
            const toggleLabels = [screen.getByText(/reimbursable$/i, {includeHiddenElements: true}), screen.getByText('common.billable', {includeHiddenElements: true})];

            for (const toggleLabel of toggleLabels) {
                expect(toggleLabel).toHaveProp('dataSet', expect.objectContaining({[CONST.COPYABLE_TEXT_ELEMENT]: true}));
                expect(toggleLabel).not.toHaveProp('dataSet', expect.objectContaining({[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}));
            }
        });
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
            expect(screen.getByTestId('menu-item-common.merchant')).toBeOnTheScreen();
        });
        expect(screen.queryByLabelText(fieldLabel('common.category'))).not.toBeOnTheScreen();
        expect(screen.queryByTestId('menu-item-Location')).not.toBeOnTheScreen();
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
                        shouldShowAnimatedBackground={false}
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
            expect(screen.getAllByTestId('menu-item-common.tag')).toHaveLength(1);
        });
        expect(screen.getByText('Engineering, Berlin, Floor 2')).toBeOnTheScreen();
        expect(screen.queryByTestId('menu-item-Tag')).not.toBeOnTheScreen();
    });

    it("keeps the full tag row read-only when a domain admin views another user's unreported managed card expense", async () => {
        // Given another user's unreported managed card expense, which a domain admin is allowed to edit
        // When the domain admin opens the expense
        await renderOtherUsersUnreportedExpenseWithTag({managedCard: true});

        // Then the full tag row can't be pressed, because editing it would use the admin's own unrelated tag lists and could clear the owner's tag
        await waitFor(() => {
            expect(screen.getByTestId('menu-item-common.tag')).toHaveTextContent('readonly');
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
            const amountItem = screen.getByTestId(/^menu-item-iou\.amount/);
            expect(amountItem).toBeOnTheScreen();
            expect(amountItem).toHaveTextContent('readonly');
        });

        await waitFor(() => {
            expect(screen.getByTestId('menu-item-common.merchant')).toBeOnTheScreen();
            expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('readonly');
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
            expect(screen.getByTestId(/^menu-item-iou\.amount/)).toHaveTextContent('editable');
            expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('editable');
            expect(screen.getByRole('button', {name: fieldLabel('common.date')})).toBeOnTheScreen();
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
            expect(screen.getByTestId(/^menu-item-iou\.amount/)).toHaveTextContent('readonly');
            expect(screen.getByTestId('menu-item-common.merchant')).toHaveTextContent('readonly');
            expect(screen.getByLabelText(fieldLabel('common.date'))).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: fieldLabel('common.date')})).not.toBeOnTheScreen();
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
            expect(screen.getByTestId(/^menu-item-iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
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
            expect(screen.getByTestId(/^menu-item-iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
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
            expect(screen.getByTestId(/^menu-item-iou\.amount.*iou\.reimbursable/i)).toBeOnTheScreen();
            expect(screen.queryByTestId(/^menu-item-iou\.amount.*iou\.nonReimbursable/i)).not.toBeOnTheScreen();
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
            expect(screen.getByTestId(/^menu-item-iou\.amount.*iou\.nonReimbursable/i)).toBeOnTheScreen();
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
        {isBetaEnabled: false, reimbursable: true, reportType: CONST.REPORT.TYPE.EXPENSE, readonly: false, shouldShowVendor: false},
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

    it('hides the vendor row on Business Central without the vendorMatching beta because Business Central is still beta-gated', async () => {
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

        // Then no vendor row is shown because Business Central still depends on the beta
        await waitFor(() => {
            expect(screen.queryByLabelText(fieldLabel('common.vendor'))).not.toBeOnTheScreen();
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
            expect(screen.getByTestId('menu-item-brick-road-indicator')).toBeOnTheScreen();
        });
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
            const customUnitRateID = 'self-dm-distance-rate';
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
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    customUnits: {
                        distance: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID: 'distance',
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                            rates: {
                                [customUnitRateID]: {
                                    customUnitRateID,
                                    currency: CONST.CURRENCY.USD,
                                    rate: 67,
                                },
                            },
                        },
                    },
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                    ...distanceTransactionUpdate,
                    amount: 201,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    comment: {
                        ...distanceTransactionUpdate.comment,
                        customUnit: {
                            ...distanceTransactionUpdate.comment.customUnit,
                            customUnitRateID,
                        },
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <ComposeProviders components={[OnyxListItemProvider]}>
                    <MoneyRequestView
                        transactionThreadReport={threadReport}
                        parentReportID={selfDMReportID}
                        expensePolicy={undefined}
                        shouldShowAnimatedBackground={false}
                    />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText(fieldLabel('common.distance'))).toBeOnTheScreen();
                expect(screen.getByTestId(/^menu-item-title-iou\.amount/)).toHaveTextContent('USD-268');
            });
            expect(screen.queryByLabelText(fieldLabel(commuterDistanceDescription))).not.toBeOnTheScreen();
        });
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
