import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SidePanelActionsContext} from '@components/SidePanel/SidePanelContextProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {IsInSidePanelContext} from '@hooks/useIsInSidePanel';
import useIsPaidPolicyAdmin from '@hooks/useIsPaidPolicyAdmin';
import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import type Navigation from '@libs/Navigation/Navigation';
import NavigationActions from '@libs/Navigation/Navigation';
import {buildOptimisticCreatedReportForUnapprovedAction} from '@libs/ReportUtils';

import HeaderView from '@pages/inbox/HeaderView';

import {joinRoom} from '@userActions/Report';
import type * as ReportType from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';

import type {KeyValueMapping} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport, createRegularChat} from '../../utils/collections/reports';
import createMock from '../../utils/createMock';
import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: () => jest.fn(),
    };
});

const mockOpenSupportTicketOrConcierge = jest.fn();

jest.mock('@hooks/useCurrentUserPersonalDetails');
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useOpenSupportTicket', () => () => ({openSupportTicketOrConcierge: mockOpenSupportTicketOrConcierge}));
// HeaderView is the only component on screen that calls this hook, so its call count is the number of times HeaderView renders
jest.mock('@hooks/useIsPaidPolicyAdmin', () => {
    const actual = jest.requireActual<{default: () => boolean}>('@hooks/useIsPaidPolicyAdmin');
    return {__esModule: true, default: jest.fn(actual.default)};
});
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportType>('@userActions/Report'),
    joinRoom: jest.fn(),
}));

const mockUseCurrentUserPersonalDetails = jest.mocked(useCurrentUserPersonalDetails);
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const currentUserAccountID = 1;

describe('HeaderView', () => {
    let navigateSpy: jest.SpyInstance | undefined;

    beforeEach(() => {
        // Set up default mock return value
        mockUseCurrentUserPersonalDetails.mockReturnValue({
            accountID: currentUserAccountID,
        });
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false}));
    });

    afterEach(async () => {
        navigateSpy?.mockRestore();
        jest.clearAllMocks();
        await Onyx.clear();
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
        initOnyxDerivedValues();
        return waitForBatchedUpdates();
    });

    it('should update invoice room title when the invoice receiver detail is updated', async () => {
        // Given an invoice room header
        const chatReportID = '1';
        const accountID = 2;
        let displayName = 'test';
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}` as const;
        const report: Report = {
            ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.INVOICE),
            invoiceReceiver: {
                accountID,
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
            },
        };
        await act(async () => {
            await Onyx.multiSet(
                createMock<KeyValueMapping>({
                    [reportKey]: report,
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                        [accountID]: {
                            accountID,
                            displayName,
                        },
                    },
                }),
            );
        });

        render(
            <LocaleContextProvider>
                <OnyxListItemProvider>
                    <HeaderView
                        onNavigationMenuButtonClicked={() => {}}
                        reportID={report.reportID}
                    />
                </OnyxListItemProvider>
            </LocaleContextProvider>,
        );

        await waitForBatchedUpdatesWithAct();

        // Report attributes recompute is coalesced onto a microtask, so the title can settle a tick after
        // the initial flush; waitFor retries until the derived recompute + re-render lands.
        await waitFor(() => expect(screen.getByTestId('DisplayNames')).toHaveTextContent(displayName));

        // When the invoice receiver display name is updated
        displayName = 'test edit';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [accountID]: {
                    displayName,
                },
            });
        });

        // Then the header title should be updated using the new display name
        await waitFor(() => expect(screen.getByTestId('DisplayNames')).toHaveTextContent(displayName));
    });

    describe.each([false, true])('Chronos timer visibility with narrow layout: %s', (shouldUseNarrowLayout) => {
        it.each([
            {isThread: false, isTimerRunning: false},
            {isThread: false, isTimerRunning: true},
            {isThread: true, isTimerRunning: false},
            {isThread: true, isTimerRunning: true},
        ])('renders the timer control only outside threads (thread: $isThread, running: $isTimerRunning)', async ({isThread, isTimerRunning}) => {
            // Given a Chronos conversation and a reply thread, with a running or stopped timer
            mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout, isSmallScreenWidth: shouldUseNarrowLayout}));
            const chronosReport = createRegularChat(10, [currentUserAccountID, CONST.ACCOUNT_ID.CHRONOS]);
            const threadReport: Report = {
                ...createRegularChat(11, [currentUserAccountID, CONST.ACCOUNT_ID.CHRONOS]),
                parentReportID: chronosReport.reportID,
                parentReportActionID: '100',
            };
            const parentAction: ReportAction = {
                reportActionID: '100',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-12-14 10:00:00.000',
                actorAccountID: CONST.ACCOUNT_ID.CHRONOS,
                childReportID: threadReport.reportID,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Tracked hours', text: 'Tracked hours'}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chronosReport.reportID}`, chronosReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, threadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chronosReport.reportID}`, {[parentAction.reportActionID]: parentAction});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CONST.ACCOUNT_ID.CHRONOS]: {accountID: CONST.ACCOUNT_ID.CHRONOS, displayName: 'Chronos'},
            });
            await Onyx.set(ONYXKEYS.NVP_CHRONOS_TIME_TRACKING, {startTime: isTimerRunning ? '2026-12-14 10:00:00' : ''});
            await waitForBatchedUpdates();

            // When the main conversation or its thread header is rendered
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                    <HeaderView
                        onNavigationMenuButtonClicked={() => {}}
                        reportID={isThread ? threadReport.reportID : chronosReport.reportID}
                    />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then neither timer state exposes a control in threads, while the main conversation retains it
            const timerButton = screen.queryByText(isTimerRunning ? /^Stop Timer/ : 'Start Timer');
            if (isThread) {
                expect(timerButton).toBeNull();
            } else {
                expect(timerButton).toBeOnTheScreen();
            }
        });
    });

    it('should go back to the Concierge chat when New chat is pressed in a Concierge thread', async () => {
        // Given the header of a thread that Concierge opened for a question
        const conciergeReportID = '10';
        const questionAction: ReportAction = {
            reportActionID: '100',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-06-01 10:00:00.000',
            actorAccountID: currentUserAccountID,
            childReportID: '11',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'How do I submit an expense?', text: 'How do I submit an expense?'}],
        };
        const threadReport: Report = {
            ...createRandomReport(11, undefined),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: conciergeReportID,
            parentReportActionID: questionAction.reportActionID,
        };
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, conciergeReportID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}`, {[questionAction.reportActionID]: questionAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, threadReport);
        await waitForBatchedUpdates();
        navigateSpy = jest.spyOn(NavigationActions, 'navigate').mockImplementation(() => {});

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <HeaderView
                    onNavigationMenuButtonClicked={() => {}}
                    reportID={threadReport.reportID}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses New chat
        fireEvent.press(screen.getByText(translateLocal('common.concierge.newChat')));

        // Then the user is taken back to the Concierge chat to ask another question
        expect(navigateSpy).toHaveBeenCalledWith(expect.stringContaining(`r/${conciergeReportID}`));
    });

    it('should show New chat as an icon in the side panel and open the Concierge chat there', async () => {
        // Given the header of a Concierge thread open in the side panel
        const conciergeReportID = '10';
        const questionAction: ReportAction = {
            reportActionID: '100',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-06-01 10:00:00.000',
            actorAccountID: currentUserAccountID,
            childReportID: '11',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'How do I submit an expense?', text: 'How do I submit an expense?'}],
        };
        const threadReport: Report = {
            ...createRandomReport(11, undefined),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: conciergeReportID,
            parentReportActionID: questionAction.reportActionID,
        };
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, conciergeReportID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}`, {[questionAction.reportActionID]: questionAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, threadReport);
        await waitForBatchedUpdates();
        navigateSpy = jest.spyOn(NavigationActions, 'navigate').mockImplementation(() => {});
        const openSidePanel = jest.fn();

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <SidePanelActionsContext.Provider value={{openSidePanel, closeSidePanel: () => {}}}>
                    <IsInSidePanelContext.Provider value>
                        <HeaderView
                            onNavigationMenuButtonClicked={() => {}}
                            reportID={threadReport.reportID}
                        />
                    </IsInSidePanelContext.Provider>
                </SidePanelActionsContext.Provider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the New chat icon
        const newChatLabel = translateLocal('common.concierge.newChat');
        expect(screen.queryByText(newChatLabel)).toBeNull();
        fireEvent.press(screen.getByLabelText(newChatLabel));

        // Then the side panel goes back to the Concierge chat, and the main pane stays where it was
        expect(openSidePanel).toHaveBeenCalledWith({forceConcierge: true});
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should keep the New chat icon in the side panel for a reply nested inside a Concierge thread', async () => {
        // Given the header of a reply thread started from an answer inside a Concierge thread, open in the side panel
        const conciergeReportID = '10';
        const conciergeThread: Report = {...createRandomReport(11, undefined), type: CONST.REPORT.TYPE.CHAT, parentReportID: conciergeReportID, parentReportActionID: '100'};
        const nestedReply: Report = {...createRandomReport(12, undefined), type: CONST.REPORT.TYPE.CHAT, parentReportID: conciergeThread.reportID, parentReportActionID: '200'};
        const answerAction: ReportAction = {
            reportActionID: '200',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-06-01 10:00:00.000',
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            childReportID: nestedReply.reportID,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Open the Create menu', text: 'Open the Create menu'}],
        };
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, conciergeReportID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${conciergeThread.reportID}`, conciergeThread);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${nestedReply.reportID}`, nestedReply);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeThread.reportID}`, {[answerAction.reportActionID]: answerAction});
        await waitForBatchedUpdates();
        const openSidePanel = jest.fn();

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <SidePanelActionsContext.Provider value={{openSidePanel, closeSidePanel: () => {}}}>
                    <IsInSidePanelContext.Provider value>
                        <HeaderView
                            onNavigationMenuButtonClicked={() => {}}
                            reportID={nestedReply.reportID}
                        />
                    </IsInSidePanelContext.Provider>
                </SidePanelActionsContext.Provider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the New chat icon
        fireEvent.press(screen.getByLabelText(translateLocal('common.concierge.newChat')));

        // Then the side panel goes back to the Concierge chat, since the back button is hidden in the wide side panel
        expect(openSidePanel).toHaveBeenCalledWith({forceConcierge: true});
    });

    it('opens the details page when the room description is pressed', async () => {
        // Given a room header with a description below the title
        const report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
            reportName: '#project',
            description: 'Project planning',
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await waitForBatchedUpdates();
        navigateSpy = jest.spyOn(NavigationActions, 'navigate').mockImplementation(() => {});

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <HeaderView
                    onNavigationMenuButtonClicked={() => {}}
                    reportID={report.reportID}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the description is pressed instead of the title
        fireEvent.press(screen.getByText(report.description));

        // Then it opens the same details page as the title
        expect(navigateSpy).toHaveBeenCalledWith(DYNAMIC_ROUTES.REPORT_DETAILS.path);
    });

    it('should display join button', async () => {
        // Given an policy room header
        const report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
            reportName: 'Test Room',
            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await waitForBatchedUpdates();

        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <HeaderView
                    onNavigationMenuButtonClicked={() => {}}
                    reportID={report.reportID}
                />
            </ComposeProviders>,
        );

        await waitForBatchedUpdatesWithAct();
        // When the header display the Join button
        const joinButton = screen.getByText('Join');
        expect(joinButton).toBeTruthy();

        // Then the joinRoom action should be called with the fields it joins by. The header subscribes to a projection without
        // the chat heartbeat fields (`last*`), so the call gets that projection rather than the stored object.
        fireEvent.press(joinButton);
        expect(joinRoom).toHaveBeenCalledWith(
            expect.objectContaining({
                reportID: report.reportID,
                parentReportID: report.parentReportID,
                parentReportActionID: report.parentReportActionID,
                participants: report.participants,
            }),
            currentUserAccountID,
        );
    });

    it('should display correct title for report with CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS parent action', async () => {
        // Given a chat thread with a CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS parent action
        const originalReportID = '100';
        const originalReportName = 'Original Report';
        const parentReportID = '200';
        const threadReportID = '300';

        const originalReport = {
            ...createRandomReport(Number(originalReportID), undefined),
            reportName: originalReportName,
        };

        const parentReport = createRandomReport(Number(parentReportID), undefined);

        const parentReportAction: ReportAction = buildOptimisticCreatedReportForUnapprovedAction(parentReportID, originalReportID);

        const threadReport = {
            ...createRandomReport(Number(threadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID,
            parentReportActionID: parentReportAction.reportActionID,
        };

        // Set report actions first so they're available when the derived value computes report names
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}` as `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`, {
            [parentReportAction.reportActionID]: parentReportAction,
        });
        await waitForBatchedUpdates();

        const originalReportKey = `${ONYXKEYS.COLLECTION.REPORT}${originalReportID}` as const;
        const parentReportKey = `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}` as const;
        const threadReportKey = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}` as const;
        await Onyx.multiSet(
            createMock<KeyValueMapping>({
                [originalReportKey]: originalReport,
                [parentReportKey]: parentReport,
                [threadReportKey]: threadReport,
            }),
        );

        render(
            <LocaleContextProvider>
                <OnyxListItemProvider>
                    <HeaderView
                        onNavigationMenuButtonClicked={() => {}}
                        reportID={threadReport.reportID}
                    />
                </OnyxListItemProvider>
            </LocaleContextProvider>,
        );

        await waitForBatchedUpdatesWithAct();

        // Then the header should display a title containing the message about held expenses
        expect(screen.getByTestId('DisplayNames')).toHaveTextContent(/created this report for any held expenses from/);
    });

    const accountManagerAccountID = 777;
    const otherAccountID = 888;
    const accountManagerCalendarLink = 'https://calendly.com/account-manager/expensify';

    const personalDetailsList = {
        [currentUserAccountID]: {accountID: currentUserAccountID, login: 'me@example.com', displayName: 'My Account'},
        [accountManagerAccountID]: {accountID: accountManagerAccountID, login: 'am@example.com', displayName: 'Account Manager'},
        [otherAccountID]: {accountID: otherAccountID, login: 'other@example.com', displayName: 'Someone Else'},
    };

    function renderHeader(reportID: string) {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <HeaderView
                    onNavigationMenuButtonClicked={() => {}}
                    reportID={reportID}
                />
            </ComposeProviders>,
        );
    }

    it('should display the localized category update message for a thread on a category update action', async () => {
        // Given an #admins room with a report action that made attendees required on a category
        const policyID = '400';
        const adminsReportID = '401';
        const threadReportID = '402';
        const rawServerMessage = 'updated the category "Advertising" by changing the Attendees from Not Required to Required';

        const parentReportAction: ReportAction = {
            reportActionID: '4001',
            actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY,
            created: '2026-01-01 00:00:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: rawServerMessage, text: rawServerMessage}],
            originalMessage: {
                categoryName: 'Advertising',
                updatedField: 'areAttendeesRequired',
                oldValue: '',
                newValue: true,
            },
        };

        const adminsReport = {
            ...createRandomReport(Number(adminsReportID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
        };

        // And a chat thread opened on that action
        const threadReport = {
            ...createRandomReport(Number(threadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
            parentReportID: adminsReportID,
            parentReportActionID: parentReportAction.reportActionID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsReportID}`, {
            [parentReportAction.reportActionID]: parentReportAction,
        });
        await waitForBatchedUpdates();

        const adminsReportKey = `${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}` as const;
        const threadReportKey = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}` as const;
        await Onyx.multiSet(
            createMock<KeyValueMapping>({
                [adminsReportKey]: adminsReport,
                [threadReportKey]: threadReport,
            }),
        );

        renderHeader(threadReport.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then the thread header should show the same copy as the system message in the chat
        await waitFor(() => expect(screen.getByTestId('DisplayNames')).toHaveTextContent(translateLocal('workspaceActions.updateAreAttendeesRequired', 'Advertising', true)));
    });

    it('should display the Book a call button in the 1:1 DM with the account manager', async () => {
        // Given a 1:1 DM with the assigned account manager who has a calendar link
        const report = createRegularChat(500, [currentUserAccountID, accountManagerAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.merge(ONYXKEYS.ACCOUNT, {accountManagerAccountID, accountManagerCalendarLink});
        });

        // When the chat header renders
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then the Book a call button is shown, and Talk to a human is not
        expect(screen.getByText(translateLocal('videoChatButtonAndMenu.tooltip'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('initialSettingsPage.talkToAHuman'))).not.toBeOnTheScreen();
    });

    it('should display Talk to a human instead of Book a call in the Concierge chat when an account manager is assigned', async () => {
        // Given the Concierge chat and an assigned account manager with a calendar link
        const report = createRegularChat(501, [currentUserAccountID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, report.reportID);
            await Onyx.merge(ONYXKEYS.ACCOUNT, {accountManagerAccountID, accountManagerCalendarLink});
        });

        // When the chat header renders
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then Talk to a human replaces Book a call
        expect(screen.getByText(translateLocal('initialSettingsPage.talkToAHuman'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('videoChatButtonAndMenu.tooltip'))).not.toBeOnTheScreen();
    });

    it('should display Talk to a human in the Concierge chat for a user with no assigned support contact', async () => {
        // Given the Concierge chat for a user with no account manager, partner manager or guide
        const report = createRegularChat(501, [currentUserAccountID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, report.reportID);
        });

        // When the chat header renders
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then Talk to a human is still shown
        expect(screen.getByText(translateLocal('initialSettingsPage.talkToAHuman'))).toBeOnTheScreen();
    });

    it.each([
        [true, false],
        [true, true],
        [false, false],
        [false, true],
    ])('should show the trial button only outside Concierge (Concierge: %s, narrow: %s)', async (isConciergeChat, shouldUseNarrowLayout) => {
        // Given an onboarding chat for a small company eligible to start a free trial
        const policyID = 'trial-policy';
        const report = isConciergeChat ? createRegularChat(501, [currentUserAccountID]) : createRandomReport(502, CONST.REPORT.CHAT_TYPE.POLICY_ADMINS);
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout, isSmallScreenWidth: shouldUseNarrowLayout}));
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, isConciergeChat ? report.reportID : '503');
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {chatReportID: report.reportID});
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {companySize: CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, type: CONST.POLICY.TYPE.CORPORATE, ownerAccountID: currentUserAccountID});
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, {autoRenew: true});
        });

        // When the onboarding chat header renders
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then Concierge keeps its two support actions without the trial button, while other onboarding chats retain it
        expect(screen.getByText(translateLocal('getAssistancePage.registerForWebinar'))).toBeOnTheScreen();
        const trialButton = screen.queryByText(translateLocal('subscription.billingBanner.preTrial.title'));
        if (isConciergeChat) {
            expect(screen.getByText(translateLocal('initialSettingsPage.talkToAHuman'))).toBeOnTheScreen();
            expect(trialButton).not.toBeOnTheScreen();
        } else {
            expect(trialButton).toBeOnTheScreen();
        }
    });

    it('should request a support ticket when Talk to a human is pressed', async () => {
        // Given the Concierge chat
        const report = createRegularChat(501, [currentUserAccountID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, report.reportID);
        });
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // When Talk to a human is pressed
        fireEvent.press(screen.getByText(translateLocal('initialSettingsPage.talkToAHuman')));

        // Then a new support ticket is requested
        expect(mockOpenSupportTicketOrConcierge).toHaveBeenCalledTimes(1);
    });

    it('should disable Talk to a human while offline', async () => {
        // Given the Concierge chat while the device is offline
        const report = createRegularChat(501, [currentUserAccountID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, report.reportID);
        });
        mockUseNetwork.mockReturnValue({isOffline: true});
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // When Talk to a human is pressed
        fireEvent.press(screen.getByText(translateLocal('initialSettingsPage.talkToAHuman')));

        // Then no ticket is requested
        expect(mockOpenSupportTicketOrConcierge).not.toHaveBeenCalled();
    });

    it('should not display Talk to a human outside the Concierge chat', async () => {
        // Given a regular chat that is not the Concierge chat
        const report = createRegularChat(502, [currentUserAccountID, otherAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
        });

        // When the chat header renders
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then Talk to a human is not shown
        expect(screen.queryByText(translateLocal('initialSettingsPage.talkToAHuman'))).not.toBeOnTheScreen();
    });

    it('should not display the Book a call button in the account manager DM when there is no calendar link', async () => {
        // Given a 1:1 DM with the account manager but no calendar link
        const report = createRegularChat(500, [currentUserAccountID, accountManagerAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.merge(ONYXKEYS.ACCOUNT, {accountManagerAccountID});
        });

        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then the Book a call button is not shown
        expect(screen.queryByText(translateLocal('videoChatButtonAndMenu.tooltip'))).not.toBeOnTheScreen();
    });

    it('should not display the Book a call button in a 1:1 DM with someone who is not the account manager', async () => {
        // Given a 1:1 DM whose participant is not the assigned account manager
        const report = createRegularChat(500, [currentUserAccountID, otherAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await Onyx.merge(ONYXKEYS.ACCOUNT, {accountManagerAccountID, accountManagerCalendarLink});
        });

        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();

        // Then the Book a call button is not shown
        expect(screen.queryByText(translateLocal('videoChatButtonAndMenu.tooltip'))).not.toBeOnTheScreen();
    });

    it('does not re-render when the details of someone outside the chat change', async () => {
        // Given a 1:1 DM header
        const report = createRegularChat(503, [currentUserAccountID, otherAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
        });
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();
        const renderCountAfterMount = jest.mocked(useIsPaidPolicyAdmin).mock.calls.length;

        // When the details of someone who isn't in the chat are updated
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountManagerAccountID]: {displayName: 'Renamed Account Manager'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the header doesn't re-render, because it reads only the details of the chat's participants
        expect(jest.mocked(useIsPaidPolicyAdmin).mock.calls.length).toBe(renderCountAfterMount);
    });

    it('re-renders with the new name when a participant of the chat is renamed', async () => {
        // Given a 1:1 DM header that shows the other participant's name
        const report = createRegularChat(504, [currentUserAccountID, otherAccountID]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
        });
        renderHeader(report.reportID);
        await waitForBatchedUpdatesWithAct();
        await waitFor(() => expect(screen.getByTestId('DisplayNames')).toHaveTextContent('Someone Else'));
        const renderCountBeforeRename = jest.mocked(useIsPaidPolicyAdmin).mock.calls.length;

        // When that participant is renamed
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[otherAccountID]: {displayName: 'Renamed Participant'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the header re-renders and shows the new name
        await waitFor(() => expect(screen.getByTestId('DisplayNames')).toHaveTextContent('Renamed Participant'));
        expect(jest.mocked(useIsPaidPolicyAdmin).mock.calls.length).toBeGreaterThan(renderCountBeforeRename);
    });

    it.each([
        {singleExpenseReportView: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, expectedReportID: '601'},
        {singleExpenseReportView: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, expectedReportID: '602'},
    ])('links a reply to a comment on a single expense to report $expectedReportID in the $singleExpenseReportView view', async ({singleExpenseReportView, expectedReportID}) => {
        // Given a report with one expense, a comment on the expense, and a thread replying to that comment
        const expenseReportID = '601';
        const transactionThreadReportID = '602';
        const replyThreadReportID = '603';
        const created = '2026-01-01 00:00:00.000';
        const iouAction: ReportAction = {
            reportActionID: '6001',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created,
            actorAccountID: currentUserAccountID,
            childReportID: transactionThreadReportID,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '$10.00 expense', text: '$10.00 expense'}],
            originalMessage: {IOUTransactionID: '6', IOUReportID: expenseReportID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1000, currency: CONST.CURRENCY.USD},
        };
        const commentAction: ReportAction = {
            reportActionID: '6002',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created,
            actorAccountID: currentUserAccountID,
            childReportID: replyThreadReportID,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Looks good', text: 'Looks good'}],
        };
        const expenseReport: Report = {
            ...createRandomReport(Number(expenseReportID), undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Lunch report',
            parentReportID: undefined,
            parentReportActionID: undefined,
        };
        const transactionThreadReport: Report = {
            ...createRandomReport(Number(transactionThreadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            reportName: 'Lunch',
            parentReportID: expenseReportID,
            parentReportActionID: iouAction.reportActionID,
        };
        const replyThreadReport: Report = {
            ...createRandomReport(Number(replyThreadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: transactionThreadReportID,
            parentReportActionID: commentAction.reportActionID,
        };
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, singleExpenseReportView);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {[iouAction.reportActionID]: iouAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {[commentAction.reportActionID]: commentAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${replyThreadReportID}`, replyThreadReport);
        await waitForBatchedUpdates();
        navigateSpy = jest.spyOn(NavigationActions, 'navigate').mockImplementation(() => {});
        renderHeader(replyThreadReportID);
        await waitForBatchedUpdatesWithAct();

        // When the user presses the link in the reply's header
        fireEvent(await screen.findByTestId('parent-navigation-subtitle-link'), 'press', {preventDefault: jest.fn(), stopPropagation: jest.fn(), nativeEvent: {}});

        // Then it opens the report that shows the comment: the expense report in the expense view, where the comment shows
        // inline, and the expense's own page in the table view
        expect(navigateSpy).toHaveBeenCalledWith(expect.stringContaining(`r/${expectedReportID}`));
    });
});
