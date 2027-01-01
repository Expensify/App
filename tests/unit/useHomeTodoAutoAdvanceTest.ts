import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useHomeTodoAutoAdvance from '@hooks/useHomeTodoAutoAdvance';

import DateUtils from '@libs/DateUtils';
import Growl from '@libs/Growl';
import {getHomeTodoReviewPause, markHomeTodoReviewActionUndone, pauseHomeTodoReview, resumeHomeTodoReview} from '@libs/HomeTodoReviewPause';
import openReportInPlace from '@libs/Navigation/helpers/openReportInPlace';
import Navigation from '@libs/Navigation/Navigation';
import {shouldShowMarkAsDone} from '@libs/ReportUtils';
import {filterReportIDsNeedingTodoAction} from '@libs/TodosUtils';
import type * as TodosUtils from '@libs/TodosUtils';

import {clearHomeTodoReview} from '@userActions/HomeTodoReview';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockIsFocused = true;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({key: 'report-route', name: 'Report', params: {}}),
    useNavigation: () => ({getState: () => ({key: 'navigator'})}),
    useIsFocused: () => mockIsFocused,
}));
jest.mock('@libs/Growl', () => ({success: jest.fn(), celebrate: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@libs/Navigation/helpers/openReportInPlace', () => jest.fn());
jest.mock('@libs/TodosUtils', () => {
    const actual = jest.requireActual<typeof TodosUtils>('@libs/TodosUtils');
    return {...actual, filterReportIDsNeedingTodoAction: jest.fn(actual.filterReportIDsNeedingTodoAction)};
});
jest.mock('@libs/ReportUtils', () => {
    const actual = jest.requireActual<Record<string, unknown> & {shouldShowMarkAsDone: typeof shouldShowMarkAsDone}>('@libs/ReportUtils');
    return {...actual, shouldShowMarkAsDone: jest.fn(actual.shouldShowMarkAsDone)};
});
jest.mock('@userActions/HomeTodoReview', () => ({
    clearHomeTodoReview: jest.fn(),
}));

const CURRENT_USER_ACCOUNT_ID = 1;
const OTHER_USER_ACCOUNT_ID = 2;
const REPORT_ID = '100';
const NEXT_REPORT_ID = '200';

const submittedReport: Report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    managerID: CURRENT_USER_ACCOUNT_ID,
};

const createApprovedAction = (reportActionID: string, created: string): ReportAction => ({
    reportActionID,
    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
    actorAccountID: CURRENT_USER_ACCOUNT_ID,
    created,
});

// A moment after the report opened, so the action stays newer than the review's baseline even within one millisecond
const ACTION_DELAY_MS = 1000;
const getActionCreatedAfterOpen = () => DateUtils.getDBTime(Date.now() + ACTION_DELAY_MS);

const createSubmittedAction = (created: string): ReportAction => ({
    reportActionID: 'submitted',
    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
    actorAccountID: CURRENT_USER_ACCOUNT_ID,
    created,
});

const renderAutoAdvance = (reportIDs = [REPORT_ID], searchKey: typeof CONST.SEARCH.SEARCH_KEYS.APPROVE | typeof CONST.SEARCH.SEARCH_KEYS.SUBMIT = CONST.SEARCH.SEARCH_KEYS.APPROVE) =>
    renderHook(
        () =>
            useHomeTodoAutoAdvance({
                reportID: REPORT_ID,
                searchKey,
                reportIDs,
            }),
        {wrapper: LocaleContextProvider},
    );

const markReportAsDone = async () => {
    await act(async () => {
        await Onyx.update([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                value: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                value: {submitted: createSubmittedAction(getActionCreatedAfterOpen())},
            },
        ]);
        await waitForBatchedUpdates();
    });
};

const approveReport = async () => {
    await act(async () => {
        await Onyx.update([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                value: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                value: {approved: createApprovedAction('approved', getActionCreatedAfterOpen())},
            },
        ]);
        await waitForBatchedUpdates();
    });
};

const createRejectedAction = (actionName: typeof CONST.REPORT.ACTIONS.TYPE.REJECTED | typeof CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER, created: string): ReportAction => ({
    reportActionID: 'rejected',
    actionName,
    actorAccountID: CURRENT_USER_ACCOUNT_ID,
    created,
});

const removeReport = async () => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        await waitForBatchedUpdates();
    });
};

describe('useHomeTodoAutoAdvance', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(shouldShowMarkAsDone).mockImplementation(jest.requireActual<{shouldShowMarkAsDone: typeof shouldShowMarkAsDone}>('@libs/ReportUtils').shouldShowMarkAsDone);
        mockIsFocused = true;
        resumeHomeTodoReview(REPORT_ID);
        await Onyx.clear();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, submittedReport);
            await waitForBatchedUpdates();
        });
    });

    it('advances when the user approves before the report actions are cached', async () => {
        // Given a report awaiting the user's approval whose actions have not loaded, as when it opens offline
        renderAutoAdvance();
        await act(waitForBatchedUpdates);

        // When the optimistic approval creates the report's actions together with the approved state
        await act(async () => {
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                    value: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                    value: {approved: createApprovedAction('approved', getActionCreatedAfterOpen())},
                },
            ]);
            await waitForBatchedUpdates();
        });

        // Then the review celebrates the finished row and returns Home, since no other report needs it
        expect(Growl.celebrate).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.HOME);
    });

    it('advances when the new approval lands in a render before the approved state', async () => {
        // Given a report awaiting the user's approval with an approval from an earlier cycle already loaded
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                older: createApprovedAction('older', '2026-11-01 10:00:00.000'),
            });
            await waitForBatchedUpdates();
        });
        renderAutoAdvance();
        await act(waitForBatchedUpdates);

        // When the user's new approval reaches the screen before the report's approved state, as the optimistic data
        // of a real action can
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                approved: createApprovedAction('approved', getActionCreatedAfterOpen()),
            });
            await waitForBatchedUpdates();
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            });
            await waitForBatchedUpdates();
        });

        // Then the review still celebrates the finished row and returns Home, since no other report needs it
        expect(Growl.celebrate).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.HOME);
    });

    it('does not advance on an older approval that loads after the report opened', async () => {
        // Given a report awaiting the user's approval whose actions have not loaded
        renderAutoAdvance();
        await act(waitForBatchedUpdates);

        // When its actions load with an approval the user made in an earlier cycle
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                older: createApprovedAction('older', '2026-11-01 10:00:00.000'),
            });
            await waitForBatchedUpdates();
        });

        // And an admin then moves the report to another approver, taking it off the user's list without a new action
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                managerID: OTHER_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();
        });

        // Then the review stays on the report, because the user took no new action on it
        expect(Growl.celebrate).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('opens the next report when the user rejects the report back to the submitter', async () => {
        // Given a report awaiting the user's approval, with a second report still to review
        jest.mocked(filterReportIDsNeedingTodoAction).mockReturnValueOnce([NEXT_REPORT_ID]);
        renderAutoAdvance([REPORT_ID, NEXT_REPORT_ID]);
        await act(waitForBatchedUpdates);

        // When the user rejects it, which reopens it for the submitter
        await act(async () => {
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                    value: {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                    value: {rejected: createRejectedAction(CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER, getActionCreatedAfterOpen())},
                },
            ]);
            await waitForBatchedUpdates();
        });

        // Then the review confirms the rejection and moves on, because the report no longer needs the user's approval
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: 'Report rejected'}));
        expect(openReportInPlace).toHaveBeenCalledWith(NEXT_REPORT_ID, 'report-route', 'navigator');
    });

    it('returns Home when the user rejects the last report back to the previous approver', async () => {
        // Given the only report in the review is awaiting the user's approval
        renderAutoAdvance();
        await act(waitForBatchedUpdates);

        // When the user rejects it back to the previous approver, which keeps it submitted
        await act(async () => {
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                    value: {managerID: OTHER_USER_ACCOUNT_ID},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                    value: {rejected: createRejectedAction(CONST.REPORT.ACTIONS.TYPE.REJECTED, getActionCreatedAfterOpen())},
                },
            ]);
            await waitForBatchedUpdates();
        });

        // Then the review celebrates the finished row with the approve row's copy, which fits a rejection too, and returns Home
        expect(Growl.celebrate).toHaveBeenCalledWith(expect.objectContaining({bodyText: "You've completed all your approval to-dos, nice work."}));
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.HOME);
    });

    it('confirms a report marked as done with mark-as-done copy', async () => {
        // Given an open report the user marks as done instead of submitting, with a second report still to review
        jest.mocked(shouldShowMarkAsDone).mockReturnValueOnce(true);
        jest.mocked(filterReportIDsNeedingTodoAction).mockReturnValueOnce([NEXT_REPORT_ID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...submittedReport, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
            await waitForBatchedUpdates();
        });
        renderAutoAdvance([REPORT_ID, NEXT_REPORT_ID], CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        await act(waitForBatchedUpdates);

        // When the user marks it as done
        await markReportAsDone();

        // Then the toast says the report was marked as done, matching the button the user pressed, not that it was submitted
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: 'Report marked as done'}));
    });

    it('celebrates the last report marked as done with mark-as-done copy', async () => {
        // Given the only open report in the review is one the user marks as done instead of submitting
        jest.mocked(shouldShowMarkAsDone).mockReturnValueOnce(true);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...submittedReport, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
            await waitForBatchedUpdates();
        });
        renderAutoAdvance([REPORT_ID], CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        await act(waitForBatchedUpdates);

        // When the user marks it as done
        await markReportAsDone();

        // Then the celebration says the reports were marked as done instead of submitted
        expect(Growl.celebrate).toHaveBeenCalledWith(expect.objectContaining({bodyText: "You've marked all your reports as done, nice work."}));
    });

    it('keeps the submit celebration when earlier reports in the review were submitted to an approver', async () => {
        // Given a review whose earlier report went to an approver on another workspace, and whose last report the user marks as done
        jest.mocked(shouldShowMarkAsDone).mockImplementation(({report}) => report?.reportID === REPORT_ID);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${NEXT_REPORT_ID}`, {...submittedReport, reportID: NEXT_REPORT_ID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...submittedReport, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
            await waitForBatchedUpdates();
        });
        renderAutoAdvance([NEXT_REPORT_ID, REPORT_ID], CONST.SEARCH.SEARCH_KEYS.SUBMIT);
        await act(waitForBatchedUpdates);

        // When the user marks the last report as done
        await markReportAsDone();

        // Then the celebration keeps the submit copy, because not every report in the review was marked as done
        expect(Growl.celebrate).toHaveBeenCalledWith(expect.objectContaining({bodyText: "You've completed all your submit to-dos, nice work."}));
    });

    it('waits for a paused review to resume before advancing', async () => {
        // Given the review is paused on the report, as while a submitted report's PDF is still generating
        renderAutoAdvance();
        await act(waitForBatchedUpdates);
        act(() => pauseHomeTodoReview(REPORT_ID));

        // When the user's action reaches the report
        await approveReport();

        // Then the review stays on the report, because the action can still be undone
        expect(Growl.celebrate).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // When the action can no longer be undone and the review resumes
        await act(async () => {
            resumeHomeTodoReview(REPORT_ID);
            await waitForBatchedUpdates();
        });

        // Then the review celebrates the finished row and returns Home
        expect(Growl.celebrate).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.HOME);
    });

    it('does not advance when a paused action is undone', async () => {
        // Given the review is paused on a report the user has acted on
        renderAutoAdvance();
        await act(waitForBatchedUpdates);
        act(() => pauseHomeTodoReview(REPORT_ID));
        await approveReport();

        // When the user undoes the action, as when they cancel the PDF of a submission
        act(() => markHomeTodoReviewActionUndone(REPORT_ID));
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await waitForBatchedUpdates();
        });

        // Then the review stays on the report and drops the pause, so a later action moves it on as usual
        expect(Growl.celebrate).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(getHomeTodoReviewPause()).toBeUndefined();
    });

    it('opens the next report when the open report is removed from another screen', async () => {
        // Given the review's report is covered by another screen and a second report still needs the user's approval
        mockIsFocused = false;
        jest.mocked(filterReportIDsNeedingTodoAction).mockReturnValueOnce([NEXT_REPORT_ID]);
        renderAutoAdvance([REPORT_ID, NEXT_REPORT_ID]);
        await act(waitForBatchedUpdates);

        // When the report is removed, as when its last expense is deleted from the Inbox
        await removeReport();

        // Then the review shows the next report in its place, so the user doesn't come back to a missing report
        expect(openReportInPlace).toHaveBeenCalledWith(NEXT_REPORT_ID, 'report-route', 'navigator');
        expect(Growl.success).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('returns Home once the user comes back to a removed report with nothing left to review', async () => {
        // Given the review's only report is covered by another screen
        mockIsFocused = false;
        const {rerender} = renderAutoAdvance();
        await act(waitForBatchedUpdates);

        // When the report is removed from another screen, and the user later comes back to the review
        await removeReport();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        mockIsFocused = true;
        rerender(undefined);
        await act(waitForBatchedUpdates);

        // Then the review ends and returns Home instead of showing the missing report
        expect(clearHomeTodoReview).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.HOME);
        expect(Growl.celebrate).not.toHaveBeenCalled();
    });

    it('leaves a report removed while on screen to the report screen', async () => {
        // Given the review's report is on screen, with a second report in the review
        renderAutoAdvance([REPORT_ID, NEXT_REPORT_ID]);
        await act(waitForBatchedUpdates);

        // When the report is removed while the user looks at it
        await removeReport();

        // Then the review doesn't navigate, because the report screen already closes a removed report
        expect(openReportInPlace).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });
});
