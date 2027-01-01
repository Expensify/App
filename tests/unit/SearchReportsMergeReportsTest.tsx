import {act, render} from '@testing-library/react-native';

import type FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type * as SearchContext from '@components/Search/SearchContext';
import type SelectionList from '@components/SelectionList';
import type {ListItem} from '@components/SelectionList/types';

import {mergeReports} from '@libs/actions/Report';
import type * as ReportActions from '@libs/actions/Report';
import {canMergeReports} from '@libs/ReportUtils';

import SearchMergeReports from '@pages/Search/SearchReportsMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, CardList, Policy, PolicyCategories, PolicyTagLists, Report} from '@src/types/onyx';

import type {ComponentProps, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const POLICY_ID = 'merge-policy';
const DESTINATION_REPORT_ID = '880001';
const SOURCE_REPORT_ID = '880002';
const OWNER_ACCOUNT_ID = 880100;
const BANK_ACCOUNT_ID = 880200;
const CARD_ID = 880300;

const BANK_ACCOUNT_LIST = createMock<BankAccountList>({[BANK_ACCOUNT_ID]: {methodID: BANK_ACCOUNT_ID, accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT}});
const CARD_LIST = createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, bank: CONST.EXPENSIFY_CARD.BANK}});
const POLICY_CATEGORIES = createMock<PolicyCategories>({Travel: {name: 'Travel', enabled: true}});
const POLICY_TAGS = createMock<PolicyTagLists>({Department: {name: 'Department', orderWeight: 0, required: false, tags: {}}});

let mockSelectRow: ComponentProps<typeof SelectionList>['onSelectRow'] | undefined;
let mockSubmitMerge: ComponentProps<typeof FormAlertWithSubmitButton>['onSubmit'] | undefined;
let mockConfirmButton: Pick<ComponentProps<typeof FormAlertWithSubmitButton>, 'message' | 'isAlertVisible' | 'isDisabled'> | undefined;

jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<typeof SearchContext>('@components/Search/SearchContext'),
    useSearchQueryContext: () => ({currentSearchHash: 1}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));

// The list only needs to hand the page its row press and footer, so it renders nothing but the footer.
jest.mock('@components/SelectionList', () => ({onSelectRow, footerContent}: Pick<ComponentProps<typeof SelectionList>, 'onSelectRow' | 'footerContent'>) => {
    mockSelectRow = onSelectRow;
    return footerContent;
});
jest.mock('@components/FormAlertWithSubmitButton', () => ({onSubmit, message, isAlertVisible, isDisabled}: ComponentProps<typeof FormAlertWithSubmitButton>) => {
    mockSubmitMerge = onSubmit;
    mockConfirmButton = {message, isAlertVisible, isDisabled};
    return null;
});
jest.mock(
    '@pages/iou/request/step/StepScreenWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => new Proxy({}, {get: (_, name) => String(name)}),
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: OWNER_ACCOUNT_ID, email: 'owner@test.com'}));
jest.mock('@libs/Navigation/Navigation', () => ({
    dismissModal: jest.fn(),
    goBack: jest.fn(),
}));
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@libs/actions/Report'),
    mergeReports: jest.fn(),
}));
// Merge eligibility has its own tests in ReportUtilsTest, so it is stubbed to let the Confirm press through.
jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    canMergeReports: jest.fn(() => true),
}));

function buildReport(reportID: string): Report {
    return createMock<Report>({reportID, type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID, ownerAccountID: OWNER_ACCOUNT_ID, reportName: reportID});
}

/** Selects the destination report plus enough source reports to reach the given total. */
async function selectReports(totalReports: number) {
    const reportIDs = Array.from({length: totalReports}, (_, index) => String(Number(DESTINATION_REPORT_ID) + index));
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, Object.fromEntries(reportIDs.map((reportID) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, buildReport(reportID)])));
    await Onyx.set(ONYXKEYS.SEARCH_MERGE_REPORT_IDS, reportIDs);
    await waitForBatchedUpdates();
    return reportIDs;
}

async function confirmMergeIntoDestination() {
    render(
        <OnyxListItemProvider>
            <SearchMergeReports />
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdates();
    act(() => {
        mockSelectRow?.(createMock<ListItem>({reportID: DESTINATION_REPORT_ID}));
    });
    await waitForBatchedUpdates();
    await act(async () => {
        await mockSubmitMerge?.();
    });
    await waitForBatchedUpdates();
}

describe('SearchMergeReports', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(canMergeReports).mockReturnValue(true);
        mockSelectRow = undefined;
        mockSubmitMerge = undefined;
        mockConfirmButton = undefined;
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SEARCH_MERGE_REPORT_IDS]: [DESTINATION_REPORT_ID, SOURCE_REPORT_ID],
            [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: createMock<Policy>({id: POLICY_ID, role: CONST.POLICY.ROLE.ADMIN}),
            [`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}` as const]: buildReport(DESTINATION_REPORT_ID),
            [`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}` as const]: buildReport(SOURCE_REPORT_ID),
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}` as const]: {},
        });
        await waitForBatchedUpdates();
    });

    it('passes the stored bank accounts, cards, categories, tags and onboarding choice to the merge', async () => {
        // Given stored data that the merge copies into the moved expenses and the destination report
        await Onyx.multiSet({
            [ONYXKEYS.BANK_ACCOUNT_LIST]: BANK_ACCOUNT_LIST,
            [ONYXKEYS.CARD_LIST]: CARD_LIST,
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const]: POLICY_CATEGORIES,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: POLICY_TAGS,
            [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_BUSINESS},
        });
        await waitForBatchedUpdates();

        // When the user picks the destination report and confirms the merge
        await confirmMergeIntoDestination();

        // Then each stored value reaches the merge, with the categories and tags of the destination report's workspace
        expect(mergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_ID],
                bankAccountList: BANK_ACCOUNT_LIST,
                cardList: CARD_LIST,
                policyCategories: POLICY_CATEGORIES,
                policyTagList: POLICY_TAGS,
                isTrackIntentUser: true,
            }),
        );
    });

    it('does not merge when the reports cannot be merged', async () => {
        // Given two reports that merge eligibility rejects, which keeps Confirm disabled
        jest.mocked(canMergeReports).mockReturnValue(false);

        // When the merge is confirmed anyway, since the handler checks eligibility again on its own
        await confirmMergeIntoDestination();

        // Then nothing is merged
        expect(mergeReports).not.toHaveBeenCalled();
    });

    it('merges as many reports as the limit allows', async () => {
        // Given a selection that is exactly at the limit, counting the report to keep
        const reportIDs = await selectReports(CONST.REPORT.MAX_REPORTS_TO_MERGE);

        // When the user picks the destination report and confirms the merge
        await confirmMergeIntoDestination();

        // Then every other report is merged into it without a warning
        expect(mockConfirmButton).toEqual({message: '', isAlertVisible: false, isDisabled: false});
        expect(mergeReports).toHaveBeenCalledWith(expect.objectContaining({destinationReportID: DESTINATION_REPORT_ID, sourceReportIDs: reportIDs.slice(1)}));
    });

    it('explains the limit and does not merge when too many reports are selected', async () => {
        // Given a selection that is one report over the limit, which the server would reject
        await selectReports(CONST.REPORT.MAX_REPORTS_TO_MERGE + 1);

        // When the merge is confirmed anyway, since the handler checks the limit again on its own
        await confirmMergeIntoDestination();

        // Then Confirm is disabled with the reason shown, and nothing is merged
        expect(mockConfirmButton).toEqual({message: 'search.mergeReports.tooManyReports', isAlertVisible: true, isDisabled: true});
        expect(mergeReports).not.toHaveBeenCalled();
    });
});
