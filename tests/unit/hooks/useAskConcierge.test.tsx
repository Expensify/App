import {act, renderHook, waitFor} from '@testing-library/react-native';

import useAskConcierge from '@components/Search/SearchRouter/useAskConcierge';

import {addAttachmentWithComment, addComment} from '@userActions/Report';
import {createTaskFromMarkdown} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 1;
const DELEGATE_ACCOUNT_ID = '99';
const TIMEZONE = 'Europe/Warsaw';
const CONCIERGE_REPORT_ID = '100';
const ADMINS_ROOM_REPORT_ID = '200';

let mockSidePanelReportID: string | undefined;
let mockIsInSidePanel = false;
let mockIsFlatNavEnabled = false;
const mockOpenConciergeAnywhere = jest.fn();
const mockSetShowFullHistory = jest.fn();
const mockUseConciergeChatHistoryActions = jest.fn<{setShowFullHistory: jest.Mock}, [boolean | undefined]>(() => ({setShowFullHistory: mockSetShowFullHistory}));

jest.mock('@hooks/useSidePanelReportID', () => ({
    __esModule: true,
    default: () => mockSidePanelReportID,
}));

jest.mock('@hooks/useOpenConciergeAnywhere', () => ({
    __esModule: true,
    default: () => ({openConciergeAnywhere: mockOpenConciergeAnywhere, isInSidePanel: mockIsInSidePanel}),
}));

jest.mock('@pages/inbox/ConciergeChatHistoryContext', () => ({
    useConciergeChatHistoryActions: (isInSidePanel?: boolean) => mockUseConciergeChatHistoryActions(isInSidePanel),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, timezone: {selected: 'Europe/Warsaw'}, login: 'user@domain.com', email: 'user@domain.com', displayName: 'User', avatar: undefined}),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => mockIsFlatNavEnabled}),
}));

jest.mock('@hooks/useDelegateAccountID', () => ({
    __esModule: true,
    default: () => '99',
}));

// Like the real actions, open the new thread through the callback once its data is written
jest.mock('@userActions/Report', () => {
    const mockOpenThread = ({conciergeThreadReportID, openInSidePanel}: {conciergeThreadReportID?: string; openInSidePanel?: (reportID: string) => void}) => {
        if (!conciergeThreadReportID) {
            return;
        }
        openInSidePanel?.(conciergeThreadReportID);
    };
    return {
        addComment: jest.fn(mockOpenThread),
        addAttachmentWithComment: jest.fn(mockOpenThread),
    };
});

jest.mock('@userActions/Task', () => ({
    createTaskFromMarkdown: jest.fn(() => false),
}));

const mockAddComment = jest.mocked(addComment);
const mockAddAttachmentWithComment = jest.mocked(addAttachmentWithComment);
const mockCreateTaskFromMarkdown = jest.mocked(createTaskFromMarkdown);

const CONCIERGE_REPORT = {reportID: CONCIERGE_REPORT_ID, reportName: 'Concierge'} as Report;
const ADMINS_ROOM_REPORT = {reportID: ADMINS_ROOM_REPORT_ID, reportName: '#admins'} as Report;
const QUICK_ACTION = {action: CONST.QUICK_ACTIONS.ASSIGN_TASK, targetAccountID: 55, chatReportID: ADMINS_ROOM_REPORT_ID};

async function seedReports() {
    await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
    await Promise.all([CONCIERGE_REPORT, ADMINS_ROOM_REPORT].map((report) => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report)));
}

function renderAskConcierge(options?: {forceConcierge?: boolean}) {
    return renderHook(() => useAskConcierge(options));
}

describe('useAskConcierge', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockSidePanelReportID = undefined;
        mockIsInSidePanel = false;
        mockIsFlatNavEnabled = false;
        jest.clearAllMocks();
        await Onyx.clear();
    });

    describe('target report resolution', () => {
        it('targets the report the side panel maps to when Concierge is not forced', async () => {
            // Given web, where the side panel maps the Home page to the #admins room for a workspace admin
            mockIsInSidePanel = true;
            mockSidePanelReportID = ADMINS_ROOM_REPORT_ID;
            await seedReports();

            // When the hook resolves its target
            const {result, rerender} = renderAskConcierge();

            // Then it targets that report, not Concierge
            expect(result.current.conciergeTargetReportID).toBe(ADMINS_ROOM_REPORT_ID);

            // When the side panel shows the thread of an earlier Concierge question
            const conciergeThread = {reportID: '300', parentReportID: CONCIERGE_REPORT_ID} as Report;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${conciergeThread.reportID}`, conciergeThread);
            mockSidePanelReportID = conciergeThread.reportID;
            rerender({});

            // Then it targets Concierge, so the next question opens a new thread
            await waitFor(() => expect(result.current.conciergeTargetReportID).toBe(CONCIERGE_REPORT_ID));
        });

        it('targets Concierge when the side panel shows a reply thread nested inside a Concierge thread', async () => {
            // Given web, with the side panel showing a thread started from a Concierge answer inside an earlier Concierge thread
            mockIsInSidePanel = true;
            await seedReports();
            const conciergeThread = {reportID: '300', parentReportID: CONCIERGE_REPORT_ID} as Report;
            const nestedThread = {reportID: '400', parentReportID: conciergeThread.reportID} as Report;
            await Promise.all([conciergeThread, nestedThread].map((report) => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report)));
            mockSidePanelReportID = nestedThread.reportID;

            // When the hook resolves its target
            const {result} = renderAskConcierge();

            // Then it targets Concierge, so a Search question starts a new thread instead of landing in the nested one
            await waitFor(() => expect(result.current.conciergeTargetReportID).toBe(CONCIERGE_REPORT_ID));
        });

        it('targets Concierge when forced, even though the side panel maps elsewhere', async () => {
            // Given web, where the side panel maps the Home page to the #admins room for a workspace admin
            mockIsInSidePanel = true;
            mockSidePanelReportID = ADMINS_ROOM_REPORT_ID;
            await seedReports();

            // When the hook is asked to force Concierge
            const {result} = renderAskConcierge({forceConcierge: true});

            // Then it targets the Concierge report
            expect(result.current.conciergeTargetReportID).toBe(CONCIERGE_REPORT_ID);
        });

        it('does not rerender when the thread open in the side panel gets a reply', async () => {
            // Given web, with the side panel showing the thread of an earlier Concierge question
            mockIsInSidePanel = true;
            await seedReports();
            const conciergeThread = {reportID: '300', parentReportID: CONCIERGE_REPORT_ID} as Report;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${conciergeThread.reportID}`, conciergeThread);
            mockSidePanelReportID = conciergeThread.reportID;
            let renderCount = 0;
            renderHook(() => {
                renderCount++;
                return useAskConcierge();
            });
            await waitForBatchedUpdates();
            const renderCountBeforeReply = renderCount;

            // When Concierge replies in that thread
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${conciergeThread.reportID}`, {lastMessageText: 'Spend is up because of travel.'});
            await waitForBatchedUpdates();

            // Then the hook does not rerender, since the reply leaves the thread's parent, and so the target, unchanged
            expect(renderCount).toBe(renderCountBeforeReply);
        });

        it('targets Concierge on native, where there is no side panel', async () => {
            // Given native, which has no side panel to route through
            await seedReports();

            // When the hook resolves its target
            const {result} = renderAskConcierge();

            // Then it targets the Concierge report
            expect(result.current.conciergeTargetReportID).toBe(CONCIERGE_REPORT_ID);
        });
    });

    describe('askConcierge', () => {
        it('opens Concierge and sends the trimmed message to the resolved report', async () => {
            // Given web, with a loaded Concierge report
            mockIsInSidePanel = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When a padded message is sent
            await act(async () => {
                await result.current.askConcierge('  Where is my expense?  ');
            });

            // Then Concierge is opened on the new thread and the trimmed text is added as a comment
            const conciergeThreadReportID = mockAddComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID;
            expect(conciergeThreadReportID).toEqual(expect.any(String));
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true, reportID: conciergeThreadReportID});
            expect(mockAddComment).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: CONCIERGE_REPORT,
                    notifyReportID: CONCIERGE_REPORT_ID,
                    text: 'Where is my expense?',
                    currentUserAccountID: ACCOUNT_ID,
                    timezoneParam: {selected: TIMEZONE},
                    shouldPlaySound: true,
                    isInSidePanel: true,
                    delegateAccountID: DELEGATE_ACCOUNT_ID,
                    conciergeReportID: CONCIERGE_REPORT_ID,
                }),
            );
        });

        it('sends the side panel context with the comment, so Concierge answers about the data on screen', async () => {
            // Given a loaded Concierge report and the Insights filters the user is looking at
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            const sidePanelContext = {
                insightsScope: {searchKey: CONST.INSIGHTS.SEARCH_KEY.SPEND, policyIDs: ['ABC123'], date: {from: '2026-01-01', to: '2026-03-31'}, groupCurrency: CONST.CURRENCY.USD},
            };

            // When the user asks Concierge to explain an insight
            await act(async () => {
                await result.current.askConcierge('Explain the data in Spend over time', sidePanelContext);
            });

            // Then the filters reach addComment alongside the message
            expect(mockAddComment).toHaveBeenCalledWith(expect.objectContaining({text: 'Explain the data in Spend over time', sidePanelContext}));
        });

        it('keeps the other Concierge messages unread with the Concierge page', async () => {
            // Given the flat navigation, where the Concierge page lists each Concierge message on its own
            mockIsFlatNavEnabled = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});

            // When the user asks Concierge something
            await act(async () => {
                await result.current.askConcierge('Where is my expense?');
            });

            // Then sending doesn't read the chat, because the user hasn't seen its other messages
            expect(mockAddComment).toHaveBeenCalledWith(expect.objectContaining({shouldReadNewAction: false}));
        });

        it('creates a task instead of a comment when the message uses the `[] task` shorthand', async () => {
            // Given web, where Concierge opens in the side panel, with a loaded Concierge report and text that the markdown task detection claims
            mockIsInSidePanel = true;
            await seedReports();
            mockCreateTaskFromMarkdown.mockReturnValueOnce(true);
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When the shorthand is sent
            await act(async () => {
                await result.current.askConcierge('  [] Buy milk  ');
            });

            // Then Concierge is still opened with its history expanded so the task shows, the detection gets the
            // trimmed text and the target report, and the text is not also posted as a plain comment.
            // The history is expanded in the side panel because that is where Concierge opens on web.
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true});
            expect(mockUseConciergeChatHistoryActions).toHaveBeenLastCalledWith(true);
            expect(mockSetShowFullHistory).toHaveBeenCalledWith(true);
            expect(mockCreateTaskFromMarkdown).toHaveBeenCalledWith(expect.objectContaining({text: '[] Buy milk', parentReport: CONCIERGE_REPORT}));
            expect(mockAddComment).not.toHaveBeenCalled();
        });

        it('passes the stored quick action to the task creation', async () => {
            // Given a loaded Concierge report and a quick action the user saved earlier, which the task creation restores if the request fails
            await seedReports();
            await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, QUICK_ACTION);
            mockCreateTaskFromMarkdown.mockReturnValueOnce(true);
            const {result} = renderAskConcierge({forceConcierge: true});

            // When the shorthand is sent
            await act(async () => {
                await result.current.askConcierge('[] Buy milk');
            });

            // Then the stored quick action reaches the task creation unchanged
            expect(mockCreateTaskFromMarkdown).toHaveBeenCalledWith(expect.objectContaining({quickAction: QUICK_ACTION}));
        });

        it('moves Help to the Concierge chat for a `[] task` sent while Help shows a Concierge thread', async () => {
            // Given web, with Help showing a reply nested inside a Concierge thread
            mockIsInSidePanel = true;
            await seedReports();
            const conciergeThread = {reportID: '300', parentReportID: CONCIERGE_REPORT_ID} as Report;
            const nestedThread = {reportID: '400', parentReportID: conciergeThread.reportID} as Report;
            await Promise.all([conciergeThread, nestedThread].map((report) => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report)));
            mockSidePanelReportID = nestedThread.reportID;
            mockCreateTaskFromMarkdown.mockReturnValueOnce(true);
            const {result} = renderAskConcierge();
            await waitFor(() => expect(result.current.conciergeTargetReportID).toBe(CONCIERGE_REPORT_ID));

            // When the shorthand is sent from Search
            await act(async () => {
                await result.current.askConcierge('[] Buy milk');
            });

            // Then the task goes to the Concierge chat and Help is forced there, since an open Help panel ignores a plain open
            expect(mockCreateTaskFromMarkdown).toHaveBeenCalledWith(expect.objectContaining({parentReport: CONCIERGE_REPORT}));
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true});
        });

        it('expands the main pane history for a `[] task` on native, where Concierge opens in the main pane', async () => {
            // Given native, where Concierge opens as its own page instead of in the side panel
            mockIsInSidePanel = false;
            await seedReports();
            mockCreateTaskFromMarkdown.mockReturnValueOnce(true);
            const {result} = renderAskConcierge({forceConcierge: true});

            // When the shorthand is sent
            await act(async () => {
                await result.current.askConcierge('[] Buy milk');
            });

            // Then the main pane history is expanded so the task shows where Concierge opens
            expect(mockUseConciergeChatHistoryActions).toHaveBeenLastCalledWith(false);
            expect(mockSetShowFullHistory).toHaveBeenCalledWith(true);
        });

        it('falls back to a comment when the text is not the task shorthand', async () => {
            // Given a loaded Concierge report and text the markdown task detection does not claim
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When a plain message is sent
            await act(async () => {
                await result.current.askConcierge('Where is my expense?');
            });

            // Then it is sent as a comment
            expect(mockCreateTaskFromMarkdown).toHaveBeenCalled();
            expect(mockAddComment).toHaveBeenCalledWith(expect.objectContaining({text: 'Where is my expense?'}));
        });

        it('does nothing for a whitespace-only message', async () => {
            // Given a loaded Concierge report
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When a whitespace-only message is sent
            await act(async () => {
                await result.current.askConcierge('   ');
            });

            // Then nothing is sent
            expect(mockOpenConciergeAnywhere).not.toHaveBeenCalled();
            expect(mockAddComment).not.toHaveBeenCalled();
        });
    });

    describe('askConciergeWithAttachment', () => {
        const FILES: FileObject[] = [{name: 'receipt.jpg', type: 'image/jpeg', uri: 'file://receipt.jpg'}];

        it('opens Concierge and sends the attachments with the trimmed text', async () => {
            // Given web, with a loaded Concierge report
            mockIsInSidePanel = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When attachments are sent with a padded caption
            result.current.askConciergeWithAttachment(FILES, '  Here it is  ');

            // Then Concierge is opened on the new thread and the attachments are added with the trimmed text
            const conciergeThreadReportID = mockAddAttachmentWithComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID;
            expect(conciergeThreadReportID).toEqual(expect.any(String));
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true, reportID: conciergeThreadReportID});
            expect(mockAddAttachmentWithComment).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: CONCIERGE_REPORT,
                    notifyReportID: CONCIERGE_REPORT_ID,
                    attachments: FILES,
                    text: 'Here it is',
                    currentUserAccountID: ACCOUNT_ID,
                    timezone: {selected: TIMEZONE},
                    shouldPlaySound: true,
                    isInSidePanel: true,
                    delegateAccountID: DELEGATE_ACCOUNT_ID,
                    conciergeReportID: CONCIERGE_REPORT_ID,
                }),
            );
        });

        it('sends attachments with no text', async () => {
            // Given a loaded Concierge report
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When attachments are sent without a caption
            result.current.askConciergeWithAttachment(FILES, '');

            // Then the attachments are still sent
            expect(mockAddAttachmentWithComment).toHaveBeenCalledWith(expect.objectContaining({attachments: FILES, text: ''}));
        });

        it('sends to the report the side panel maps to when Concierge is not forced', async () => {
            // Given web, where the side panel maps the Home page to the #admins room for a workspace admin
            mockIsInSidePanel = true;
            mockSidePanelReportID = ADMINS_ROOM_REPORT_ID;
            await seedReports();
            const {result} = renderAskConcierge();
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When attachments are sent
            result.current.askConciergeWithAttachment(FILES, 'Here it is');

            // Then they go to that report, not Concierge
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: false});
            expect(mockAddAttachmentWithComment).toHaveBeenCalledWith(
                expect.objectContaining({report: ADMINS_ROOM_REPORT, notifyReportID: ADMINS_ROOM_REPORT_ID, isInSidePanel: true, conciergeReportID: CONCIERGE_REPORT_ID}),
            );
        });
    });

    describe('Concierge threads', () => {
        const FILES: FileObject[] = [{name: 'receipt.jpg', type: 'image/jpeg', uri: 'file://receipt.jpg'}];

        it('shows the new thread in the side panel instead of sending the user to the Inbox', async () => {
            // Given web, where Concierge answers each question in its own thread
            mockIsInSidePanel = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When a question is asked from the Home page
            await act(async () => {
                await result.current.askConcierge('Where is my expense?');
            });

            // Then a thread is created without navigating to it
            const conciergeThreadReportID = mockAddComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID;
            expect(conciergeThreadReportID).toEqual(expect.any(String));
            expect(typeof mockAddComment.mock.calls.at(0)?.at(0)?.openInSidePanel).toBe('function');

            // And the side panel shows that thread
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true, reportID: conciergeThreadReportID});
        });

        it('sends the user to the thread on native, where there is no side panel', async () => {
            // Given native, where Concierge answers each question in its own thread
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When a question is asked
            await act(async () => {
                await result.current.askConcierge('Where is my expense?');
            });

            // Then the thread is created and navigated to, and no side panel is opened
            expect(mockAddComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID).toEqual(expect.any(String));
            expect(mockAddComment).toHaveBeenCalledWith(expect.objectContaining({openInSidePanel: undefined}));
            expect(mockOpenConciergeAnywhere).not.toHaveBeenCalled();
        });

        it('shows the thread in the side panel for a single attachment', async () => {
            // Given web, where Concierge answers each question in its own thread
            mockIsInSidePanel = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When one attachment is sent
            result.current.askConciergeWithAttachment(FILES, 'Here it is');

            // Then the side panel shows the thread it was posted to
            const conciergeThreadReportID = mockAddAttachmentWithComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID;
            expect(conciergeThreadReportID).toEqual(expect.any(String));
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true, reportID: conciergeThreadReportID});
        });

        it('shows the thread in the side panel for several attachments', async () => {
            // Given web, where Concierge answers each question in its own thread
            mockIsInSidePanel = true;
            await seedReports();
            const {result} = renderAskConcierge({forceConcierge: true});
            expect(result.current.shouldShowAskConcierge).toBe(true);

            // When two attachments are sent at once
            result.current.askConciergeWithAttachment([...FILES, {name: 'second.jpg', type: 'image/jpeg', uri: 'file://second.jpg'}], 'Here they are');

            // Then the side panel shows the thread they were posted to
            const conciergeThreadReportID = mockAddAttachmentWithComment.mock.calls.at(0)?.at(0)?.conciergeThreadReportID;
            expect(conciergeThreadReportID).toEqual(expect.any(String));
            expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true, reportID: conciergeThreadReportID});
        });
    });
});
