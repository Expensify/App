import {act, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import RenderHTML from '@components/RenderHTML';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import UserPills from '@components/UserPills';

import useThemeStyles from '@hooks/useThemeStyles';

import * as PlatformUtils from '@libs/getPlatform';

import {lineHeightScale} from '@styles/typography';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists, Transaction} from '@src/types/onyx';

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

// Rich HTML rendering has its own suite; inspect the selection props without mounting its native engine here.
jest.mock('@components/RenderHTML', () => () => null);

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

const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};
let renderedThemeStyles: ReturnType<typeof useThemeStyles> | undefined;

function ThemeStylesObserver() {
    const styles = useThemeStyles();

    React.useEffect(() => {
        renderedThemeStyles = styles;
    }, [styles]);

    return null;
}

const renderMoneyRequestView = (threadReport: ReturnType<typeof LHNTestUtils.getFakeReport>, policy?: PartialDeep<Policy>, readonly = false, isFromMergeTransaction = false) =>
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
                    mergeTransactionID={isFromMergeTransaction ? transactionID : undefined}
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

    it('keeps rich descriptions selectable while read-only copy uses plain text', async () => {
        // Given a read-only expense whose description contains formatting and an entity.
        const platform = jest.spyOn(PlatformUtils, 'default').mockReturnValue(CONST.PLATFORM.WEB);
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {comment: '<strong>Lunch &amp; client</strong>'}});
        });

        // When its actual composed description row renders on web.
        renderMoneyRequestView(threadReport, undefined, true);
        await waitForBatchedUpdatesWithAct();
        const row = screen.getByLabelText(fieldLabel('common.description'));

        // Then HTML receives selection support, but its copy action receives mention-resolved plain text.
        expect(within(row).UNSAFE_getByType(RenderHTML).props.isSelectable).toBe(true);
        expect(within(row).UNSAFE_getByType(MenuItem.Copy).props.value).toBe('Lunch & client');
        expect(screen.queryByRole('button', {name: fieldLabel('common.description')})).toBeNull();
        platform.mockRestore();
    });

    it('keeps paid amount typography and its checkmark outside the trailing actions', async () => {
        // Given a reimbursable expense on a settled report.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData(true);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {reimbursable: true});
        });

        // When the paid amount is rendered.
        renderMoneyRequestView(threadReport);
        await waitForBatchedUpdatesWithAct();
        const row = screen.getByLabelText(/^iou\.amount/i);
        const content = within(row).UNSAFE_getByType(MenuItem.Content);

        // Then the headline value and paid checkmark stay together rather than joining the copy control.
        expect(within(content).UNSAFE_getByType(MenuItem.FieldValue).props.style).toBe(renderedThemeStyles?.textHeadlineH2);
        expect(within(content).UNSAFE_getAllByType(Icon)).toHaveLength(1);
        expect(within(content).UNSAFE_getByType(Icon).props.src).toEqual(expect.objectContaining({testID: 'mock-expensify-icon-Checkmark'}));
        expect(within(row).UNSAFE_getByType(MenuItem.Copy).props.value).toContain('5000');
    });

    it('keeps read-only attendee pills outside text leaves and exposes their copy action', async () => {
        // Given an expense with an external attendee in a workspace that tracks attendees.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        const attendeePolicy = {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true};
        await setupTestData();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, attendeePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                comment: {attendees: [{email: 'guest@example.com', displayName: 'Guest', avatarUrl: 'https://example.com/avatar.png'}]},
            });
        });

        // When the read-only attendee field is composed.
        renderMoneyRequestView(threadReport, attendeePolicy, true);
        await waitForBatchedUpdatesWithAct();
        const row = screen.getByLabelText(/^iou.attendees,/);

        // Then pills retain block layout and selection, while copying remains available without an edit button.
        expect(within(row).UNSAFE_queryByType(MenuItem.FieldValue)).toBeNull();
        expect(within(row).UNSAFE_getByType(UserPills).props.isSelectable).toBe(true);
        expect(within(row).UNSAFE_getByType(MenuItem.Copy).props.value).toContain('Guest');
        expect(screen.getByText(/^iou.attendees/)).toHaveStyle({lineHeight: lineHeightScale.label});
        expect(screen.queryByRole('button', {name: /^iou.attendees,/})).toBeNull();
    });

    it('does not turn the report None placeholder into a copyable value', async () => {
        // Given a read-only merge preview with no selected destination report.
        const threadReport = {...LHNTestUtils.getFakeReport(), parentReportID: expenseReportID, parentReportActionID};
        await setupTestData();

        // When the report row renders the translated None placeholder.
        renderMoneyRequestView(threadReport, undefined, true, true);
        await waitForBatchedUpdatesWithAct();
        const row = screen.getByLabelText('common.report, common.none');

        // Then the placeholder remains visible without gaining a read-only copy action.
        expect(row).toHaveTextContent(/common.none/);
        expect(within(row).UNSAFE_queryByType(MenuItem.Copy)).toBeNull();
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
        expect(screen.getByRole('button', {name: fieldLabel('common.merchant')})).toBeOnTheScreen();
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
        expect(screen.getByRole('button', {name: fieldLabel('common.merchant')})).toBeOnTheScreen();
        expect(screen.getByRole('button', {name: /^iou\.amount/i})).toBeOnTheScreen();

        // When the user turns off Exchange rate in the report's column settings.
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS, [CONST.SEARCH.TABLE_COLUMNS.MCC, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Exchange rate disappears even though the transaction still has conversion data.
        expect(screen.queryByLabelText(fieldLabel('common.exchangeRate'))).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.mcc, 0012')).toBeOnTheScreen();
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
        expect(screen.getByLabelText(/^iou\.amount/i)).toBeOnTheScreen();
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
            const amountItem = screen.getByRole('button', {name: /^iou\.amount/i});
            expect(amountItem).toBeOnTheScreen();
        });

        await waitFor(() => {
            expect(screen.getByRole('button', {name: fieldLabel('common.merchant')})).toBeOnTheScreen();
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
        expect(screen.getByRole('button', {name: /^iou\.amount/i})).toBeOnTheScreen();
        expect(screen.queryByTestId('menu-item-Empty')).not.toBeOnTheScreen();
        if (hasEnabledSibling) {
            expect(screen.getByTestId('menu-item-Location')).toHaveTextContent('editable');
        } else {
            expect(screen.queryByTestId('menu-item-Location')).not.toBeOnTheScreen();
        }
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
            const affectedRows = [renderedRows.find(({description}) => description === longTagName)];

            expect(affectedRows).not.toContain(undefined);
            for (const row of affectedRows) {
                expect(row?.descriptionTextStyle).toEqual([renderedThemeStyles?.breakWord, renderedThemeStyles?.userSelectNone]);
            }
            expect(screen.getByText(/^iou\.amount/i)).toHaveStyle([renderedThemeStyles?.breakWord, renderedThemeStyles?.userSelectNone]);
            expect(screen.getByText('common.description')).toHaveStyle(renderedThemeStyles?.breakWord);
            expect(screen.getByText('common.report')).toHaveStyle(renderedThemeStyles?.breakWord);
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
            expect(screen.getByLabelText(fieldLabel('common.merchant'))).toBeOnTheScreen();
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
            const amountItem = screen.getByLabelText(/^iou\.amount/i);
            expect(amountItem).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: /^iou\.amount/i})).toBeNull();
        });

        await waitFor(() => {
            expect(screen.getByLabelText(fieldLabel('common.merchant'))).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: fieldLabel('common.merchant')})).toBeNull();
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
            expect(screen.getByRole('button', {name: /^iou\.amount/i})).toBeOnTheScreen();
            expect(screen.getByRole('button', {name: fieldLabel('common.merchant')})).toBeOnTheScreen();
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
            expect(screen.getByLabelText(/^iou\.amount/i)).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: /^iou\.amount/i})).toBeNull();
            expect(screen.getByLabelText(fieldLabel('common.merchant'))).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: fieldLabel('common.merchant')})).toBeNull();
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
                expect(screen.getByLabelText(/^iou\.amount/i)).toHaveTextContent(/USD-268/);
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
