import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {WRITE_COMMANDS} from '@libs/API/types';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {waitForIdle} from '@libs/Network/SequentialQueue';

import type {AuthScreensParamList} from '@navigation/types';

import AttachmentModalScreen from '@pages/media/AttachmentModalScreen';
import {AttachmentModalContextProvider} from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import AddAttachmentModalCarouselView from '@pages/media/AttachmentModalScreen/routes/report/ReportAddAttachmentModalContent/AddAttachmentModalCarouselView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, ReportActions} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {withPersonalDetails} from '../utils/PersonalDetailsTestUtils';
import {getFetchMockCalls, getGlobalFetchMock, setupGlobalFetchMock, signInWithTestUser, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const Stack = createPlatformStackNavigator<AuthScreensParamList>();

setupGlobalFetchMock();

jest.mock('@rnmapbox/maps', () => {
    return {
        default: jest.fn(),
        MarkerView: jest.fn(),
        setAccessToken: jest.fn(),
    };
});
jest.mock('@src/components/Attachments/AttachmentCarousel/Pager/usePageScrollHandler', () => jest.fn());

const renderPage = (initialRouteName: typeof SCREENS.REPORT_ATTACHMENTS | typeof SCREENS.REPORT_ADD_ATTACHMENT, initialParams: AuthScreensParamList[typeof SCREENS.REPORT_ATTACHMENTS]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, AttachmentModalContextProvider, CurrentReportIDContextProvider, PortalProvider, PlaybackContextProvider]}>
            <NavigationContainer>
                <Stack.Navigator initialRouteName={initialRouteName}>
                    <Stack.Screen
                        name={SCREENS.REPORT_ATTACHMENTS}
                        component={AttachmentModalScreen}
                        initialParams={initialRouteName === SCREENS.REPORT_ATTACHMENTS ? initialParams : undefined}
                    />
                    <Stack.Screen
                        name={SCREENS.REPORT_ADD_ATTACHMENT}
                        component={AttachmentModalScreen}
                        initialParams={initialRouteName === SCREENS.REPORT_ADD_ATTACHMENT ? initialParams : undefined}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
};

/** Returns the params of the OpenReport request sent for the given report */
const getOpenReportParams = (reportID: string) => {
    const openReportRequest = getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).find((request) => {
        const body = request[1]?.body;
        const requestParams = body instanceof FormData ? Object.fromEntries(body) : {};
        return requestParams?.reportID === reportID;
    });
    const body = openReportRequest?.[1]?.body;
    return body instanceof FormData ? Object.fromEntries(body) : undefined;
};

// // Given report attachment data results consisting of involved user login, user account id, report & report action and attachment id
const TEST_USER_LOGIN = 'test@test.com';
const TEST_USER_ACCOUNT_ID = 1;
const reportAttachmentID = '7487537791562875';
const reportActionAttachmentID = '7006877151048865417';
const reportAttachmentOnyx: Report = {
    reportName: 'Chat Report',
    currency: 'USD',
    description: '',
    errorFields: {},
    hasOutstandingChildRequest: false,
    hasOutstandingChildTask: false,
    isCancelledIOU: false,
    isOwnPolicyExpenseChat: false,
    isPinned: false,
    isWaitingOnBankAccount: false,
    lastActionType: 'ADDCOMMENT',
    lastActorAccountID: TEST_USER_ACCOUNT_ID,
    lastMessageHtml:
        '<img src="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png.1024.jpg" data-expensify-source="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png" data-name="Screenshot_2025-02-05_at_13.03.32.png" data-expensify-height="408" data-expensify-width="980" />',
    lastMessageText: '[Attachment]',
    lastReadSequenceNumber: 0,
    lastReadTime: '2025-02-05 07:32:45.788',
    lastVisibleActionCreated: '2025-02-05 07:29:21.593',
    lastVisibleActionLastModified: '2025-02-05 07:29:21.593',
    managerID: 0,
    nonReimbursableTotal: 0,
    oldPolicyName: '',
    ownerAccountID: 0,
    participants: {
        [TEST_USER_ACCOUNT_ID]: {
            notificationPreference: 'always',
        },
    },
    permissions: ['read', 'write'],
    policyID: '_FAKE_',
    reportID: '7487537791562875',
    stateNum: 0,
    statusNum: 0,
    total: 0,
    type: 'chat',
    unheldNonReimbursableTotal: 0,
    unheldTotal: 0,
    welcomeMessage: '',
    writeCapability: 'all',
};
const reportActionsAttachmentOnyx: ReportActions = {
    [reportActionAttachmentID]: {
        person: [
            {
                type: 'TEXT',
                style: 'strong',
                text: TEST_USER_LOGIN,
            },
        ],
        actorAccountID: TEST_USER_ACCOUNT_ID,
        message: [
            {
                type: 'COMMENT',
                html: '<img src="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png.1024.jpg" data-expensify-source="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png" data-name="Screenshot_2025-02-05_at_13.03.32.png" data-expensify-height="408" data-expensify-width="980" />',
                text: '[Attachment]',
                isEdited: false,
                whisperedTo: [],
                isDeletedParentAction: false,
                deleted: '',
            },
        ],
        originalMessage: {
            html: '<img src="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png.1024.jpg" data-expensify-source="https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png" data-name="Screenshot_2025-02-05_at_13.03.32.png" data-expensify-height="408" data-expensify-width="980" />',
            lastModified: '2025-02-05 07:29:21.593',
        },
        avatar: 'https://d1wpcgnaa73g0y.cloudfront.net/c751290e0b771edfe5a0f1eeaf6aea98baf7c70c.png',
        created: '2025-02-05 07:29:21.593',
        timestamp: 1738740561,
        reportActionTimestamp: 1738740561593,
        automatic: false,
        actionName: 'ADDCOMMENT',
        shouldShow: true,
        reportActionID: '7006877151048865417',
        lastModified: '2025-02-05 07:29:21.593',
        whisperedToAccountIDs: [],
    },
};

describe('ReportAttachments', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: TEST_USER_ACCOUNT_ID, email: TEST_USER_LOGIN},
                ...withPersonalDetails({[TEST_USER_ACCOUNT_ID]: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN}}),
            },
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });
    beforeEach(async () => {
        global.fetch = getGlobalFetchMock();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        await waitForBatchedUpdatesWithAct();

        // Given a test user is signed in with Onyx setup and some initial data
        await signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await waitForIdle();
        await act(async () => {
            await Onyx.clear();
        });

        jest.clearAllMocks();
    });
    it('should display the attachment if the source link is origin url', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportAttachmentID}`, reportAttachmentOnyx);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportAttachmentID}`, reportActionsAttachmentOnyx);
        });

        await waitForBatchedUpdatesWithAct();

        // Given the report attachments params
        const params: AuthScreensParamList[typeof SCREENS.REPORT_ATTACHMENTS] = {
            source: 'https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png',
            type: 'r',
            reportID: '7487537791562875',
            isAuthTokenRequired: true,
            originalFileName: 'Screenshot_2025-02-05_at_13.03.32.png',
            accountID: TEST_USER_ACCOUNT_ID,
        };

        // And ReportAttachments is opened
        renderPage(SCREENS.REPORT_ATTACHMENTS, params);

        await waitForBatchedUpdatesWithAct();

        // Then the not here page and the loading spinner should not appear.
        expect(screen.queryByText(translateLocal('notFound.notHere'))).toBeNull();
        expect(screen.queryByTestId('attachment-loading-spinner')).toBeNull();
    });
    it('should fetch the report id, if the report has not yet been opened by the user', async () => {
        // Given the report attachments params
        const params: AuthScreensParamList[typeof SCREENS.REPORT_ATTACHMENTS] = {
            source: 'https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png',
            type: 'r',
            reportID: '7487537791562875',
            isAuthTokenRequired: true,
            originalFileName: 'Screenshot_2025-02-05_at_13.03.32.png',
            accountID: TEST_USER_ACCOUNT_ID,
        };

        // And ReportAttachments is opened
        renderPage(SCREENS.REPORT_ATTACHMENTS, params);
        await waitForBatchedUpdatesWithAct();

        const openReportRequest = getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).find((request) => {
            const body = request[1]?.body;
            const requestParams = body instanceof FormData ? Object.fromEntries(body) : {};
            return requestParams?.reportID === params.reportID;
        });

        // Then the report should fetched by OpenReport API command
        expect(openReportRequest).toBeDefined();
    });

    it.each([SCREENS.REPORT_ATTACHMENTS, SCREENS.REPORT_ADD_ATTACHMENT])(
        "sends the report policy's full policy snapshot marker when %s fetches a cached workspace report",
        async (screenName) => {
            // Given a cached workspace report whose actions are not loaded, and a full policy snapshot marker for its policy
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportAttachmentID}`, {...reportAttachmentOnyx, policyID: 'policy1'});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}policy1`, {lastModified: 123});
            });
            await waitForBatchedUpdatesWithAct();

            // When the attachment screen opens for an attachment of that report
            renderPage(screenName, {
                source: 'https://staging.expensify.com/chat-attachments/7006877151048865417/w_d060af4fb7ac4a815e6ed99df9ef8dd216fdd8c7.png',
                type: 'r',
                reportID: reportAttachmentID,
                isAuthTokenRequired: true,
                originalFileName: 'Screenshot_2025-02-05_at_13.03.32.png',
                accountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdatesWithAct();

            // Then the report is fetched with the marker, so OpenReport can skip the large policy collections
            expect(getOpenReportParams(reportAttachmentID)).toEqual(expect.objectContaining({fullPolicySnapshotPolicyID: 'policy1', fullPolicySnapshotLastModified: '123'}));
        },
    );

    it.each([
        {scenario: 'a loaded chat', canPost: true, hasReport: true, hasLoaded: true, hasActions: true, attachmentID: undefined, shouldFetch: false},
        {scenario: 'a chat not opened since reload', canPost: true, hasReport: true, hasLoaded: false, hasActions: true, attachmentID: undefined, shouldFetch: false},
        {
            scenario: 'a chat whose first load is still running',
            canPost: true,
            hasReport: true,
            hasLoaded: false,
            hasActions: true,
            isLoadingAtOpen: true,
            attachmentID: undefined,
            shouldFetch: false,
        },
        {scenario: 'a chat without cached messages', canPost: true, hasReport: true, hasLoaded: false, hasActions: false, attachmentID: undefined, shouldFetch: false},
        {scenario: 'a chat missing from Onyx', canPost: true, hasReport: false, hasLoaded: false, hasActions: false, attachmentID: undefined, shouldFetch: true},
        {scenario: 'a chat the user cannot post in', canPost: false, hasReport: true, hasLoaded: true, hasActions: true, attachmentID: undefined, shouldFetch: true},
        {scenario: 'a missing target action', canPost: true, hasReport: true, hasLoaded: true, hasActions: true, attachmentID: '90000001_0', shouldFetch: true},
    ])('checks whether attachment preview needs OpenReport for $scenario', async ({hasReport, canPost, hasLoaded, hasActions, isLoadingAtOpen = false, attachmentID, shouldFetch}) => {
        // Given a chat whose Onyx data matches the scenario, because a picked file only needs a chat the user can post in to show its preview
        await act(async () => {
            // Set explicitly, because a report written by an earlier test can land after Onyx.clear
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.REPORT}${reportAttachmentID}`,
                hasReport ? {...reportAttachmentOnyx, permissions: canPost ? undefined : [CONST.REPORT.PERMISSIONS.READ]} : null,
            );
            if (hasActions) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportAttachmentID}`, reportActionsAttachmentOnyx);
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportAttachmentID}`, {
                hasOnceLoadedReportActions: hasLoaded,
                isLoadingInitialReportActions: isLoadingAtOpen,
            });
        });
        await waitForBatchedUpdatesWithAct();
        const mockFetch = getGlobalFetchMock();
        global.fetch = mockFetch;
        mockFetch.pause();
        try {
            // When the user picks a new file to send in that chat
            renderPage(SCREENS.REPORT_ADD_ATTACHMENT, {
                reportID: reportAttachmentID,
                attachmentID,
                file: {name: 'receipt.jpg', uri: 'blob:local-receipt', type: 'image/jpeg', width: 800, height: 600},
            });
            await waitForBatchedUpdatesWithAct();

            // Then OpenReport and the spinner appear only when the chat still needs loading, otherwise the photo shows right away
            expect({
                requests: getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).length,
                spinner: !!screen.queryByTestId('attachment-loading-spinner'),
                preview: !!screen.UNSAFE_queryByType(AddAttachmentModalCarouselView),
            }).toEqual({requests: shouldFetch ? 1 : 0, spinner: shouldFetch, preview: !shouldFetch});

            if (!shouldFetch) {
                // And the preview shows the picked file itself
                expect(screen.UNSAFE_getByType(AddAttachmentModalCarouselView).props.files).toEqual([expect.objectContaining({uri: 'blob:local-receipt'})]);

                // An unrelated background refresh should not hide the locally selected photo.
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportAttachmentID}`, {isLoadingInitialReportActions: true});
                });
                await waitForBatchedUpdatesWithAct();
                expect(screen.queryByTestId('attachment-loading-spinner')).toBeNull();
                expect(screen.UNSAFE_queryByType(AddAttachmentModalCarouselView)).not.toBeNull();
                expect(getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT)).toHaveLength(0);
            }
        } finally {
            await act(async () => {
                await mockFetch.resume();
            });
            await waitForBatchedUpdatesWithAct();
        }
    });
});
