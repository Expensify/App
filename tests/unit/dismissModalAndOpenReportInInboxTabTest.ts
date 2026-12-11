import {mergeExpenseAddedGrowlTransactionIDs} from '@libs/actions/Transaction';
import {isFlowDiscardPromptSuppressed, releaseFlowDiscardPromptSuppression} from '@libs/Navigation/helpers/discardPromptState';
import dismissModalAndOpenReportInInboxTab from '@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab';
import type isReportOpenInRHP from '@libs/Navigation/helpers/isReportOpenInRHP';
import Navigation from '@libs/Navigation/Navigation';

const mockIsSearchTopmostFullScreenRoute = jest.fn<boolean, []>();
const mockIsReportOpenInRHP = jest.fn<ReturnType<typeof isReportOpenInRHP>, Parameters<typeof isReportOpenInRHP>>();
const mockGetTrackingState = jest.fn<boolean, []>();

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => mockIsSearchTopmostFullScreenRoute());
jest.mock(
    '@libs/Navigation/helpers/isReportOpenInRHP',
    () =>
        (...args: Parameters<typeof isReportOpenInRHP>) =>
            mockIsReportOpenInRHP(...args),
);
jest.mock('@libs/Navigation/helpers/isReportOpenInSuperWideRHP', () => () => false);
jest.mock('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue', () => (callback: () => void) => {
    callback();
});
jest.mock('@libs/actions/Transaction', () => ({
    mergeExpenseAddedGrowlTransactionIDs: jest.fn(),
}));
jest.mock('@libs/getIsNarrowLayout', () => () => false);
jest.mock('@libs/telemetry/submitFollowUpAction', () => ({
    isTracking: () => mockGetTrackingState(),
    endSubmitFollowUpActionSpan: jest.fn(),
    setPendingSubmitFollowUpAction: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    dismissModal: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissModalWithReport: jest.fn(),
    pop: jest.fn(),
    navigate: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(() => ({
            routes: [{state: {key: 'rhp-key'}}],
        })),
    },
}));

jest.mock('@react-navigation/native');

describe('dismissModalAndOpenReportInInboxTab', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetTrackingState.mockReturnValue(false);
        mockIsReportOpenInRHP.mockReturnValue(false);
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
    });

    it('should call dismissModalWithReport when report is not in RHP and not on search', () => {
        const reportID = 'report-123';
        dismissModalAndOpenReportInInboxTab(reportID, undefined, false);

        expect(Navigation.dismissModalWithReport).toHaveBeenCalledWith({reportID});
    });

    it('should call dismissModal when on search page', () => {
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        dismissModalAndOpenReportInInboxTab('report-123', undefined, false);

        expect(Navigation.dismissModal).toHaveBeenCalled();
        expect(Navigation.dismissModalWithReport).not.toHaveBeenCalled();
    });

    it('should call dismissModal when reportID is undefined', () => {
        dismissModalAndOpenReportInInboxTab(undefined, undefined, false);

        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('should skip RHP logic for invoices', () => {
        mockIsReportOpenInRHP.mockReturnValue(true);
        const reportID = 'report-123';
        dismissModalAndOpenReportInInboxTab(reportID, true, false);

        // Should fall through to dismissModalWithReport, not use RHP logic
        expect(Navigation.dismissToPreviousRHP).not.toHaveBeenCalled();
        expect(Navigation.dismissModalWithReport).toHaveBeenCalledWith({reportID});
    });

    it('should remove the pending growl before navigating to a multi-expense report', () => {
        // Given a new transaction will be shown in a multi-expense report
        const reportID = 'report-123';
        const transactionID = 'transaction-123';
        mockIsReportOpenInRHP.mockReturnValue(true);

        // When the modal is dismissed and the expense report navigation is queued
        dismissModalAndOpenReportInInboxTab(reportID, undefined, true, transactionID);

        // Then the pending growl is consumed before navigating to the expense report
        expect(mergeExpenseAddedGrowlTransactionIDs).toHaveBeenCalledWith({
            [transactionID]: null,
        });
        expect(Navigation.navigate).toHaveBeenCalled();
    });

    it('should keep the pending growl when navigating to an Inbox chat', () => {
        // Given a new transaction will be shown in an Inbox chat rather than a multi-expense report
        const reportID = 'report-123';
        const transactionID = 'transaction-123';

        // When the modal is dismissed and the chat is opened
        dismissModalAndOpenReportInInboxTab(reportID, undefined, false, transactionID);

        // Then the pending growl is kept
        expect(mergeExpenseAddedGrowlTransactionIDs).not.toHaveBeenCalled();
    });

    describe('discard prompt mute', () => {
        let muteStatesWhenClosing: boolean[];

        const recordMuteStateWhenClosing = () => {
            muteStatesWhenClosing.push(isFlowDiscardPromptSuppressed());
        };

        beforeEach(() => {
            releaseFlowDiscardPromptSuppression();
            muteStatesWhenClosing = [];
            jest.mocked(Navigation.dismissModal).mockImplementation(recordMuteStateWhenClosing);
            jest.mocked(Navigation.dismissModalWithReport).mockImplementation(recordMuteStateWhenClosing);
            jest.mocked(Navigation.pop).mockImplementation(recordMuteStateWhenClosing);
            jest.mocked(Navigation.dismissToPreviousRHP).mockImplementation(recordMuteStateWhenClosing);
        });

        afterEach(() => {
            releaseFlowDiscardPromptSuppression();
        });

        it('mutes the prompt before opening the report in the Inbox', () => {
            // Given the expense was created for a report that isn't open in the RHP, so the flow closes and the report opens
            const reportID = 'report-123';

            // When the flow is closed after the expense was created
            dismissModalAndOpenReportInInboxTab(reportID, undefined, false);

            // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a created expense
            expect(Navigation.dismissModalWithReport).toHaveBeenCalledWith({reportID});
            expect(muteStatesWhenClosing).toEqual([true]);
        });

        it('mutes the prompt before closing the flow over Search', () => {
            // Given the person is on Search, so the flow only closes and Search stays visible
            mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);

            // When the flow is closed after the expense was created
            dismissModalAndOpenReportInInboxTab('report-123', undefined, false);

            // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a created expense
            expect(Navigation.dismissModal).toHaveBeenCalled();
            expect(muteStatesWhenClosing).toEqual([true]);
        });

        it('mutes the prompt before going back to the report open in the RHP', () => {
            // Given the expense was created from a report open in the RHP, so only the flow screens on top of it close
            mockIsReportOpenInRHP.mockReturnValue(true);

            // When the flow is closed after the expense was created
            dismissModalAndOpenReportInInboxTab('report-123', undefined, false);

            // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a created expense
            expect(Navigation.pop).toHaveBeenCalledWith('rhp-key');
            expect(muteStatesWhenClosing).toEqual([true]);
        });

        it('mutes the prompt before going back to the RHP under the flow to open a report with several expenses', () => {
            // Given the expense was added to a report open in the RHP that now has several expenses, so the flow closes and the report reopens
            mockIsReportOpenInRHP.mockReturnValue(true);

            // When the flow is closed after the expense was created
            dismissModalAndOpenReportInInboxTab('report-123', undefined, true, 'transaction-123');

            // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a created expense
            expect(Navigation.dismissToPreviousRHP).toHaveBeenCalled();
            expect(muteStatesWhenClosing).toEqual([true]);
        });
    });
});
