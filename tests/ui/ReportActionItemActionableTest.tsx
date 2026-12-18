import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import useThemeStyles from '@hooks/useThemeStyles';

import {openLink} from '@libs/actions/Link';
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import {setHasRadio} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {getIOUActionForReportID} from '@libs/ReportActionsUtils';
import type * as UrlType from '@libs/Url';

import PaymentContent from '@pages/inbox/report/actionContents/PaymentContent';
import ReportActionItem from '@pages/inbox/report/ReportActionItem';
import ReportActionItemMessage from '@pages/inbox/report/ReportActionItemMessage';
import ReportActionItemParentAction from '@pages/inbox/report/ReportActionItemParentAction';

import colors from '@styles/theme/colors';

import {onModalDidClose} from '@userActions/Modal';
import * as ReportActions from '@userActions/Report';

import type CONFIGType from '@src/CONFIG';
import type CONSTType from '@src/CONST';
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import * as ReportActionUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, DecisionName, Report, ReportAction} from '@src/types/onyx';
import type {OriginalMessage} from '@src/types/onyx/ReportAction';
import type ReportActionName from '@src/types/onyx/ReportActionName';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@react-navigation/native');

// Stub `@libs/actions/Link` without spreading `requireActual` — its transitive Navigation/ReportUtils
// chain races with the lightweight `useOnyx → SearchContext` import path and can hand consumers
// (e.g. ReportActionItemMessageWithExplain) the real `openLink` reference before the mock factory
// finishes wiring up. Reimplement only the URL helpers AnchorRenderer needs for internal-link detection.
jest.mock('@libs/actions/Link', () => {
    const Url = jest.requireActual<typeof UrlType>('@libs/Url');
    const CONSTreal = jest.requireActual<{default: typeof CONSTType}>('@src/CONST').default;
    const CONFIGreal = jest.requireActual<{default: typeof CONFIGType}>('@src/CONFIG').default;
    return {
        openLink: jest.fn(),
        openOldDotLink: jest.fn(),
        openExternalLink: jest.fn(),
        openTravelDotLink: jest.fn(),
        openReportFromDeepLink: jest.fn(),
        getTravelDotLink: jest.fn(),
        buildOldDotURL: jest.fn(),
        buildTravelDotURL: jest.fn(),
        getInternalNewExpensifyPath: (href: string) => {
            if (!href) {
                return '';
            }
            const attrPath = Url.getPathFromURL(href);
            return (Url.hasSameExpensifyOrigin(href, CONSTreal.NEW_EXPENSIFY_URL) ||
                Url.hasSameExpensifyOrigin(href, CONSTreal.STAGING_NEW_EXPENSIFY_URL) ||
                Url.hasSameExpensifyOrigin(href, CONSTreal.QA_NEW_EXPENSIFY_URL) ||
                href.startsWith(CONSTreal.DEV_NEW_EXPENSIFY_URL)) &&
                !CONSTreal.PATHS_TO_TREAT_AS_EXTERNAL.some((p) => attrPath.startsWith(p))
                ? attrPath
                : '';
        },
        getInternalExpensifyPath: (href: string) => {
            if (!href) {
                return '';
            }
            const attrPath = Url.getPathFromURL(href);
            const hasExpensifyOrigin = Url.hasSameExpensifyOrigin(href, CONFIGreal.EXPENSIFY.EXPENSIFY_URL) || Url.hasSameExpensifyOrigin(href, CONFIGreal.EXPENSIFY.STAGING_API_ROOT);
            if (!hasExpensifyOrigin || attrPath.startsWith(CONFIGreal.EXPENSIFY.CONCIERGE_URL_PATHNAME) || attrPath.startsWith(CONFIGreal.EXPENSIFY.DEVPORTAL_URL_PATHNAME)) {
                return '';
            }
            return attrPath;
        },
    };
});

jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const ACTOR_ACCOUNT_ID = 123456789;
const actorEmail = 'test@test.com';

const createReportAction = (actionName: ReportActionName, originalMessageExtras: Partial<OriginalMessage<ReportActionName>>) =>
    createMock<ReportAction>({
        reportActionID: '12345',
        actorAccountID: ACTOR_ACCOUNT_ID,
        created: '2025-07-12 09:03:17.653',
        actionName,
        automatic: true,
        shouldShow: true,
        avatar: '',
        person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
        message: [{type: 'COMMENT', html: 'some message', text: 'some message'}],

        originalMessage: {
            ...originalMessageExtras,
        },
    });

describe('ReportActionItem', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
        jest.spyOn(ReportActionUtils, 'getIOUActionForReportID').mockImplementation(getIOUActionForReportID);
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        setHasRadio(true);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ACTOR_ACCOUNT_ID]: {
                    accountID: ACTOR_ACCOUNT_ID,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_9.png',
                    displayName: actorEmail,
                    login: actorEmail,
                },
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    function renderItemWithAction(action: ReportAction, isLatestConciergeFeedbackAction = false, report?: Report) {
        return render(
            <ComposeProviders
                components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
            >
                <ScreenWrapper testID="test">
                    <PortalProvider>
                        <ReportActionItem
                            reportsParentHierarchy={undefined}
                            chatReport={undefined}
                            report={report}
                            transactionThreadReport={undefined}
                            parentReportAction={undefined}
                            action={action}
                            displayAsGroup={false}
                            shouldDisplayNewMarker={false}
                            isFirstVisibleReportAction={false}
                            isLatestConciergeFeedbackAction={isLatestConciergeFeedbackAction}
                        />
                    </PortalProvider>
                </ScreenWrapper>
            </ComposeProviders>,
        );
    }

    describe('Actionable alerts, previews, and remaining action types', () => {
        it('keeps the export failure visible after the viewer loses access to Connections', async () => {
            // Given an admin viewing an export failure on a Control workspace
            const policyID = 'export-failure-policy';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED, {policyID, failedReportCount: 1});
            const report = createMock<Report>({reportID: 'export-failure-room', policyID, type: CONST.REPORT.TYPE.CHAT});

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID, email: actorEmail});
                await Onyx.merge(policyKey, {id: policyID, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN});
            });
            renderItemWithAction(action, false, report);
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryAllByRole('link', {name: 'workspace settings'}).length).toBeGreaterThan(0);

            // When the viewer becomes a People Admin
            await act(async () => {
                await Onyx.merge(policyKey, {role: CONST.POLICY.ROLE.PEOPLE_ADMIN});
            });
            await waitForBatchedUpdatesWithAct();

            // Then they can still read the alert without being sent to an inaccessible page
            expect(screen.getByText('1 report failed to export. Please fix the issue in workspace settings.')).toBeOnTheScreen();
            expect(screen.queryAllByRole('link', {name: 'workspace settings'})).toHaveLength(0);
        });

        it.each([false, true])('keeps sync failures readable without a settings link for People Admins (Classic: %s)', async (isClassicPreferred) => {
            // Given a workspace admin who can open Connections in their preferred app
            const policyID = 'sync-failure-policy';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED, {
                label: 'QuickBooks Online',
                errorMessage: 'Invalid &lt;token&gt; &amp; credentials',
                recurrenceCount: 3,
            });
            const report = createMock<Report>({reportID: 'sync-failure-room', policyID, type: CONST.REPORT.TYPE.CHAT});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID, email: actorEmail});
                await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {classicRedirect: {dismissed: isClassicPreferred}});
                await Onyx.merge(policyKey, {id: policyID, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN});
            });
            renderItemWithAction(action, false, report);
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryAllByRole('link', {name: 'workspace settings'}).length).toBeGreaterThan(0);

            // When their role changes to People Admin, Connections is no longer accessible
            await act(async () => {
                await Onyx.merge(policyKey, {role: CONST.POLICY.ROLE.PEOPLE_ADMIN});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the error and recurrence remain readable without a link to an inaccessible page
            expect(
                screen.getByText('there was a problem syncing with QuickBooks Online ("Invalid <token> & credentials"). Please fix the issue in workspace settings. (Repeated 3 times.)'),
            ).toBeOnTheScreen();
            expect(screen.queryAllByRole('link', {name: 'workspace settings'})).toHaveLength(0);
        });

        it.each([
            {isOffline: false, didFetchNames: true},
            {isOffline: false, didFetchNames: false},
            {isOffline: true, didFetchNames: false},
        ])('lets an admin choose among failed reports from different chats (offline: $isOffline, loaded names: $didFetchNames)', async ({isOffline, didFetchNames}) => {
            // Given a manual retry alert with failures across chats and a cached policy that still has Auto Sync enabled
            const policyID = 'manual-export-policy';
            const report = createMock<Report>({
                reportID: 'manual-export-room',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            });
            const cachedReportIDs = Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT - 4}, (_unused, index) => 10_000 + index);
            const failedReportIDs = [123, 456, 789, 790, ...cachedReportIDs];
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED, {
                policyID,
                failedReportCount: failedReportIDs.length,
                failedReportIDs,
                actionableForAccountIDs: [ACTOR_ACCOUNT_ID],
                isManualRetryOnly: true,
            });
            const openReport = jest.spyOn(ReportActions, 'openReport').mockImplementation(() => {});
            const fetchReportList = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(
                didFetchNames
                    ? {
                          reportNames: Object.fromEntries([
                              ['789', 'Uncached trip'],
                              ['790', 'Uncached invoice'],
                          ]),
                      }
                    : {jsonCode: 404},
            );
            const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const isTopmostRouteModalScreen = jest.spyOn(Navigation, 'isTopmostRouteModalScreen').mockReturnValue(false);

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {
                    accountID: ACTOR_ACCOUNT_ID,
                    email: actorEmail,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {realmId: 'test-realm', autoSync: {enabled: true}},
                            lastSync: {isConnected: true},
                        },
                    },
                });
                setHasRadio(!isOffline);
                await Promise.all(
                    cachedReportIDs.map((failedReportID) =>
                        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${failedReportID}`, {
                            reportID: String(failedReportID),
                            reportName: `Expense ${failedReportID}`,
                        }),
                    ),
                );
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}123`, {
                    reportID: '123',
                    reportName: '出張経費',
                    parentReportID: '100',
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}456`, {
                    reportID: '456',
                    reportName: 'Alice trip &amp; meals &lt;QBO&gt;',
                    parentReportID: '200',
                    type: CONST.REPORT.TYPE.INVOICE,
                });
            });
            // When the assigned admin views the reports
            const {unmount} = renderItemWithAction(action, false, report);
            await waitForBatchedUpdatesWithAct();
            expect(openReport).not.toHaveBeenCalled();
            fireEvent.press(screen.getByText(translateLocal('bulkAction.viewFailedReports')));
            await waitForBatchedUpdatesWithAct();

            // Then they can search reports from both chats by name or ID and open the result they choose
            expect(screen.queryByText(translateLocal('report.actions.type.reExportFailedReports'))).toBeNull();
            const expenseReportLabel = `出張経費 (${translateLocal('common.reportID')} 123)`;
            const invoiceReportLabel = `Alice trip & meals <QBO> (${translateLocal('common.reportID')} 456)`;
            const uncachedReportLabel = `${translateLocal('common.reportID')} 789`;
            expect(await screen.findByText(expenseReportLabel)).toBeOnTheScreen();
            expect(screen.getByText(invoiceReportLabel)).toBeOnTheScreen();
            expect(navigate).not.toHaveBeenCalled();
            expect(openReport).not.toHaveBeenCalled();

            const loadedReportLabel = `Uncached trip (${translateLocal('common.reportID')} 789)`;
            if (isOffline) {
                expect(fetchReportList).not.toHaveBeenCalled();
            } else {
                expect(fetchReportList).toHaveBeenCalledTimes(1);
                expect(fetchReportList).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.GET_REPORT_NAMES, {returnValueList: 'reportNames', reportIDList: '789,790'});
            }
            if (didFetchNames) {
                expect(await screen.findByText(loadedReportLabel)).toBeOnTheScreen();
                expect(screen.getByText(`Uncached invoice (${translateLocal('common.reportID')} 790)`)).toBeOnTheScreen();
            } else {
                expect(screen.getByText(uncachedReportLabel)).toBeOnTheScreen();
            }

            const searchInput = screen.getByLabelText(translateLocal('common.search'));
            // Advance the search debounce explicitly so CI load cannot delay filtering past the assertions.
            jest.useFakeTimers();
            const search = async (value: string) => {
                fireEvent.changeText(searchInput, value);
                await act(async () => {
                    jest.advanceTimersByTime(CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME);
                });
            };
            try {
                await search('出張');
                expect(screen.queryByText(invoiceReportLabel)).toBeNull();
                expect(screen.getByText(expenseReportLabel)).toBeOnTheScreen();
                await search('789');
                expect(screen.getByText(didFetchNames ? loadedReportLabel : uncachedReportLabel)).toBeOnTheScreen();
                if (didFetchNames) {
                    await search('Uncached trip');
                    expect(screen.getByText(loadedReportLabel)).toBeOnTheScreen();
                    expect(screen.queryByText(invoiceReportLabel)).toBeNull();
                }
                await search('trip & meals');
                expect(screen.getByText(invoiceReportLabel)).toBeOnTheScreen();
                expect(screen.queryByText(uncachedReportLabel)).toBeNull();
                await search('456');
                fireEvent.press(screen.getByText(invoiceReportLabel));
                // The test renderer does not finish the modal's exit animation.
                act(() => onModalDidClose());
                await waitFor(() => expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('456')));
                expect(navigate).toHaveBeenCalledTimes(1);
            } finally {
                unmount();
                jest.useRealTimers();
                navigate.mockRestore();
                isTopmostRouteModalScreen.mockRestore();
                openReport.mockRestore();
                fetchReportList.mockRestore();
            }
        });

        it.each([CONST.REPORT.TYPE.CHAT, CONST.REPORT.TYPE.SUPPORT_TICKET])('shows the appropriate mention invite options for %s', async (type) => {
            // Given a workspace admin mentioning someone outside their workspace
            const policyID = 'mention-invite-policy';
            const report = createMock<Report>({
                reportID: '123',
                policyID,
                type,
                ownerAccountID: ACTOR_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID, email: actorEmail});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, role: CONST.POLICY.ROLE.ADMIN});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            });
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER, {inviteeAccountIDs: [999], inviteeEmails: ['stranger@test.com']});

            // When the mention invite prompt appears
            renderItemWithAction(action, false, report);
            await waitForBatchedUpdatesWithAct();

            // Then tickets offer only chat invitations and dismissal
            expect(screen.getByText(translateLocal('actionableMentionWhisperOptions.inviteToChat'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('actionableMentionWhisperOptions.nothing'))).toBeOnTheScreen();
            expect(!!screen.queryByText(translateLocal('actionableMentionWhisperOptions.inviteToSubmitExpense'))).toBe(type !== CONST.REPORT.TYPE.SUPPORT_TICKET);
        });

        it('hides an unanswered mention invitation when the support ticket is resolved', async () => {
            // Given a customer who has not answered a mention invitation on an open ticket
            const report = createMock<Report>({
                reportID: '123',
                type: CONST.REPORT.TYPE.SUPPORT_TICKET,
                ownerAccountID: ACTOR_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID, email: actorEmail});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            });
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER, {inviteeAccountIDs: [999], inviteeEmails: ['stranger@test.com']});
            renderItemWithAction(action, false, report);
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('actionableMentionWhisperOptions.inviteToChat'))).toBeOnTheScreen();

            // When the rep resolves the ticket before the customer accepts the invitation
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED});
            });

            // Then the customer can dismiss the prompt but cannot invite anyone
            expect(screen.queryByText(translateLocal('actionableMentionWhisperOptions.inviteToChat'))).not.toBeOnTheScreen();
            expect(screen.getByText(translateLocal('actionableMentionWhisperOptions.nothing'))).toBeOnTheScreen();
        });

        it('CHANGE_POLICY renders changed workspace message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY, {fromPolicy: 'pA', toPolicy: 'pB'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/changed the workspace/i)).toBeOnTheScreen();
        });

        it('TRAVEL_UPDATE renders via BasicMessage', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE, {
                operation: 'BOOKING_TICKETED',
                start: {date: '2025-07-15', shortName: 'SFO'},
                end: {date: '2025-07-15', shortName: 'LAX'},
                route: {airlineCode: 'UA', number: '100'},
                confirmations: [{value: 'ABC123', name: 'Confirmation'}],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/SFO/)).toBeOnTheScreen();
        });

        const remainingBranchesWithRealData = [
            {testTitle: 'ADD_CATEGORY', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY, originalMessage: {categoryName: 'Travel'}, assertion: /Travel/},
            {testTitle: 'UPDATE_TAG_LIST', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST, originalMessage: {tagListName: 'Projects'}, assertion: /Projects/},
            {
                testTitle: 'UPDATE_TAG_LIST_REQUIRED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED,
                originalMessage: {tagListsName: 'Projects', isRequired: true},
                assertion: /Projects/,
            },
            {
                testTitle: 'UPDATE_CUSTOM_UNIT_SUB_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_SUB_RATE,
                originalMessage: {customUnitName: 'Distance', customUnitRateName: 'Standard', customUnitSubRateName: 'Toll', updatedField: 'rate', oldValue: '0.10', newValue: '0.15'},
                assertion: /Toll/,
            },
            {
                testTitle: 'DELETE_CUSTOM_UNIT_SUB_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_SUB_RATE,
                originalMessage: {customUnitName: 'Distance', customUnitRateName: 'Standard', removedSubRateName: 'Toll'},
                assertion: /Toll/,
            },
            {
                testTitle: 'UPDATE_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                originalMessage: {updatedField: 'preventSelfApproval', newValue: 'true', oldValue: 'false'},
                assertion: /Prevent self-approval/i,
            },
            {
                testTitle: 'UPDATE_REIMBURSER',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSER,
                originalMessage: {reimburser: {email: 'reimb@test.com', name: 'Reimb', accountID: 555}, previousReimburser: {email: 'old@test.com', name: 'OldReimb', accountID: 444}},
                assertion: /reimb@test\.com/,
            },
            {
                testTitle: 'UPDATE_REIMBURSEMENT_CHOICE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_CHOICE,
                originalMessage: {newChoice: 'reimburseYes', oldChoice: 'reimburseNo'},
                assertion: /Direct/,
            },
            {
                testTitle: 'ADD_BUDGET',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_BUDGET,
                originalMessage: {entityType: 'category', categoryName: 'Meals', newValue: {frequency: 'monthly', shared: 100000}},
                assertion: /Meals/,
            },
            {
                testTitle: 'UPDATE_BUDGET',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_BUDGET,
                originalMessage: {entityType: 'category', categoryName: 'Meals', newValue: {frequency: 'monthly', shared: 200000}, oldValue: {frequency: 'monthly', shared: 100000}},
                assertion: /Meals/,
            },
            {
                testTitle: 'DELETE_BUDGET',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_BUDGET,
                originalMessage: {entityType: 'category', categoryName: 'Meals', oldValue: {frequency: 'monthly', shared: 100000}},
                assertion: /Meals/,
            },
            {
                testTitle: 'isActionableCardFraudAlert',
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT,
                originalMessage: {maskedCardNumber: '****1234', triggerMerchant: 'SuspiciousShop', triggerAmount: 5000, currency: 'USD'},
                assertion: /suspicious activity/i,
            },
            {
                testTitle: 'isActionableMentionWhisper',
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                originalMessage: {inviteeAccountIDs: [999], inviteeEmails: ['stranger@test.com']},
                assertion: /isn't a member/i,
            },
            {
                testTitle: 'isCardBrokenConnectionAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN,
                originalMessage: {cardID: 100, cardName: 'My Card'},
                assertion: /My Card/,
            },
            {
                testTitle: 'isCardBrokenConnectionAction 30 days',
                actionName: CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS,
                originalMessage: {cardID: 100, cardName: 'My Card'},
                assertion: /My Card connection has been broken for 30 days/,
            },
            {
                testTitle: 'INDIVIDUAL_BUDGET_NOTIFICATION',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INDIVIDUAL_BUDGET_NOTIFICATION,
                originalMessage: {
                    budgetName: 'Travel',
                    budgetFrequency: 'monthly',
                    budgetAmount: '$1,000',
                    budgetTypeForNotificationMessage: 'category',
                    thresholdPercentage: 80,
                    totalSpend: '$800',
                    unsubmittedSpend: '$200',
                    userEmail: 'user@test.com',
                    awaitingApprovalSpend: '$100',
                    approvedReimbursedClosedSpend: '$500',
                },
                assertion: /Travel/,
            },
            {
                testTitle: 'SHARED_BUDGET_NOTIFICATION',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SHARED_BUDGET_NOTIFICATION,
                originalMessage: {
                    budgetName: 'Office',
                    budgetFrequency: 'monthly',
                    budgetAmount: '$5,000',
                    budgetTypeForNotificationMessage: 'category',
                    thresholdPercentage: 90,
                    totalSpend: '$4,500',
                    unsubmittedSpend: '$500',
                    awaitingApprovalSpend: '$300',
                    approvedReimbursedClosedSpend: '$3,700',
                },
                assertion: /Office/,
            },
        ];

        it.each(remainingBranchesWithRealData)('$testTitle action', async ({actionName, originalMessage, assertion}) => {
            const action = createReportAction(actionName, originalMessage);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(assertion)).toBeOnTheScreen();
        });

        describe('isActionableCardFraudAlert buttons', () => {
            const CARD_ID = 1;
            const FRAUD_REPORT_ID = '111';
            const fraudAlertMessage = {cardID: CARD_ID, maskedCardNumber: '****1234', triggerMerchant: 'SuspiciousShop', triggerAmount: 5000, currency: 'USD'};
            const fraudAlertAction = {...createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT, fraudAlertMessage), reportID: FRAUD_REPORT_ID};

            it('shows the buttons to the cardholder while the fraud is live', async () => {
                // Given the current user's card has live fraud pointing at the report that holds the alert
                await act(async () => {
                    await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, nameValuePairs: {possibleFraud: {fraudAlertReportID: Number(FRAUD_REPORT_ID)}}}});
                });
                await waitForBatchedUpdatesWithAct();

                // When the fraud alert renders
                renderItemWithAction(fraudAlertAction);
                await waitForBatchedUpdatesWithAct();

                // Then the cardholder can resolve it
                expect(screen.getByText('Yes, I do')).toBeOnTheScreen();
                expect(screen.getByText("No, it wasn't me")).toBeOnTheScreen();
            });

            it('hides the buttons from a user who is not the cardholder', async () => {
                // Given a workspace admin whose card list does not contain the flagged card
                // When the fraud alert renders
                renderItemWithAction(fraudAlertAction);
                await waitForBatchedUpdatesWithAct();

                // Then the admin sees the alert but no buttons, since the backend rejects anyone but the cardholder
                expect(screen.getByText(/suspicious activity/i)).toBeOnTheScreen();
                expect(screen.queryByText('Yes, I do')).not.toBeOnTheScreen();
                expect(screen.queryByText("No, it wasn't me")).not.toBeOnTheScreen();
            });

            it('hides the buttons from the cardholder once the fraud is cleared on the card', async () => {
                // Given the backend cleared possibleFraud on the cardholder's card without resolving the alert
                await act(async () => {
                    await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, nameValuePairs: {}}});
                });
                await waitForBatchedUpdatesWithAct();

                // When the fraud alert renders
                renderItemWithAction(fraudAlertAction);
                await waitForBatchedUpdatesWithAct();

                // Then there is nothing left to resolve
                expect(screen.queryByText('Yes, I do')).not.toBeOnTheScreen();
                expect(screen.queryByText("No, it wasn't me")).not.toBeOnTheScreen();
            });
        });

        it('isCardBrokenConnectionAction falls back to card.cardName from CARD_LIST when originalMessage has no cardName', async () => {
            const CARD_ID_KEY = '100';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.CARD_LIST, {
                    [CARD_ID_KEY]: {cardID: 100, cardName: 'Onyx Card'},
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN, {cardID: 100});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Onyx Card/)).toBeOnTheScreen();
        });

        it('isCardBrokenConnectionAction renders tappable bank login link for personal broken connection', async () => {
            const CARD_ID_KEY = '100';

            jest.mocked(openLink).mockClear();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.CARD_LIST, {
                    [CARD_ID_KEY]: {cardID: 100, cardName: 'Broken Card', lastScrapeResult: 401},
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN, {cardID: 100, cardName: 'Broken Card'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            const bankLoginLink = screen.getByText('Log into your bank');
            fireEvent.press(bankLoginLink);

            expect(openLink).toHaveBeenCalledTimes(1);
            expect(openLink).toHaveBeenCalledWith(expect.stringContaining('/personal-card/100'), expect.anything(), expect.anything(), undefined);
        });

        it('isCardBrokenConnectionAction renders tappable bank login link for personal broken connection 30 days', async () => {
            const CARD_ID_KEY = '100';

            jest.mocked(openLink).mockClear();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.CARD_LIST, {
                    [CARD_ID_KEY]: {cardID: 100, cardName: 'Broken Card', lastScrapeResult: 401},
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS, {cardID: 100, cardName: 'Broken Card'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Broken Card connection has been broken for 30 days/)).toBeOnTheScreen();

            const bankLoginLink = screen.getByText('Log into your bank');
            fireEvent.press(bankLoginLink);

            expect(openLink).toHaveBeenCalledTimes(1);
            expect(openLink).toHaveBeenCalledWith(expect.stringContaining('/personal-card/100'), expect.anything(), expect.anything(), undefined);
        });

        it('isCardBrokenConnectionAction renders no tappable link when card connection is not broken', async () => {
            const CARD_ID_KEY = '100';

            jest.mocked(openLink).mockClear();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.CARD_LIST, {
                    [CARD_ID_KEY]: {cardID: 100, cardName: 'Healthy Card', lastScrapeResult: 200},
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN, {cardID: 100, cardName: 'Healthy Card'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Healthy Card/)).toBeOnTheScreen();
            expect(screen.getByText(/Log into your bank/)).toBeOnTheScreen();
            expect(screen.queryAllByRole('link', {name: /Log into your bank/i})).toHaveLength(0);
        });

        // isActionableJoinRequest renders ReportActionItemBasicMessage inside a View wrapper
        it('isActionableJoinRequest renders join request message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/requested to join/i)).toBeOnTheScreen();
        });

        it('isActionableReportMentionWhisper renders message and yes/no buttons', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER, {});
            const messageText = "Heads up, #test5 doesn't exist yet. Do you want to create it?";
            action.message = [{type: 'COMMENT', html: messageText, text: messageText}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Heads up, #test5 doesn't exist yet/)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('common.yes'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('common.no'))).toBeOnTheScreen();
        });

        it('isActionableMentionInviteToSubmitExpenseConfirmWhisper renders message and confirm button', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER, {});
            const messageText = "Great, you chose to invite them to the workspace! I've invited user and they'll submit expenses in their expense chat.";
            action.message = [{type: 'COMMENT', html: messageText, text: messageText}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Great, you chose to invite them/)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('common.buttonConfirm'))).toBeOnTheScreen();
        });

        it('isCardIssuedAction renders card issued message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Expensify Card/)).toBeOnTheScreen();
        });

        it('isTaskAction renders task completed message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/marked as complete/i)).toBeOnTheScreen();
        });

        it('isIOURequestReportAction renders TransactionPreview in a SELF_DM chat', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}txn123`, {
                    transactionID: 'txn123',
                    amount: 1000,
                    currency: 'USD',
                    merchant: 'TestMerchant',
                    created: '2025-07-12',
                    reportID: 'chatReport1',
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}chatReport1`, {
                    reportID: 'chatReport1',
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: 'txn123',
                }),
                reportID: 'chatReport1',
            } as ReportAction;
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'chatReport1', chatReportID: 'chatReport1', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM}}
                                transactionThreadReport={undefined}
                                parentReportAction={undefined}
                                action={action}
                                displayAsGroup={false}
                                shouldDisplayNewMarker={false}
                                isFirstVisibleReportAction={false}
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/TestMerchant/)).toBeOnTheScreen();
        });

        it('isIOURequestReportAction renders TransactionPreview when the action lives in an expense report', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}txn456`, {
                    transactionID: 'txn456',
                    amount: 1200,
                    currency: 'USD',
                    merchant: 'ExpenseReportMerchant',
                    created: '2026-06-16',
                    reportID: 'expenseReport1',
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}expenseReport1`, {
                    reportID: 'expenseReport1',
                    chatReportID: 'workspaceChat1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}workspaceChat1`, {
                    reportID: 'workspaceChat1',
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: 'txn456',
                }),
                reportID: 'expenseReport1',
            } as ReportAction;
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'expenseReport1', chatReportID: 'workspaceChat1', type: CONST.REPORT.TYPE.EXPENSE}}
                                transactionThreadReport={undefined}
                                parentReportAction={undefined}
                                action={action}
                                displayAsGroup={false}
                                shouldDisplayNewMarker={false}
                                isFirstVisibleReportAction={false}
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/ExpenseReportMerchant/)).toBeOnTheScreen();
        });

        it('isTripPreview renders TripRoomPreview', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW, {linkedReportID: 'tripReport1'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(translateLocal('iou.viewDetails'))).toBeOnTheScreen();
        });

        it('isTripPreview renders TripRoomPreview with live reportName from Onyx', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}tripReportLive`, {
                    reportID: 'tripReportLive',
                    reportName: 'Paris Trip 2026',
                    currency: 'USD',
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW, {linkedReportID: 'tripReportLive'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Paris Trip 2026')).toBeOnTheScreen();
        });

        it('isTripPreview renders trip dates from report name-value-pair tripData', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}tripReportDates`, {
                    reportID: 'tripReportDates',
                    reportName: 'Paris Trip',
                    currency: 'USD',
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}tripReportDates`, {
                    tripData: {
                        tripID: 'trip-1',
                        startDate: '2026-01-01T12:00:00Z',
                        endDate: '2026-01-03T12:00:00Z',
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW, {linkedReportID: 'tripReportDates'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // A same-month range is joined the way the language writes it, which in English is an en dash. `\s` also
            // matches the thin spaces `Intl` puts around it.
            expect(screen.getByText(/Jan 1\s–\s3/)).toBeOnTheScreen();
        });

        it('isCreatedTaskReportAction renders TaskPreview', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {taskReportID: 'task123'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getAllByLabelText(translateLocal('task.task')).length).toBeGreaterThan(0);
        });

        it('isCreatedTaskReportAction renders TaskPreview with live title from Onyx', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}task456`, {
                    reportID: 'task456',
                    reportName: 'LiveTaskTitle',
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {taskReportID: 'task456'}),
                childReportID: 'task456',
            } as ReportAction;
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/LiveTaskTitle/)).toBeOnTheScreen();
        });

        it('REPORT_PREVIEW renders MoneyRequestReportPreview', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, {linkedReportID: 'iouReport1'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('MoneyRequestReportPreviewContent-wrapper')).toBeOnTheScreen();
        });

        const HARVEST_REPORT_ID = 'harvestReport123';
        const ORIGINAL_REPORT_ID = 'origReport123';

        it('CREATED harvest renders CreateHarvestReportAction via BasicMessage', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${HARVEST_REPORT_ID}`, {
                    origin: 'harvest',
                    originalID: ORIGINAL_REPORT_ID,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                transactionThreadReport={undefined}
                                report={{reportID: HARVEST_REPORT_ID}}
                                parentReportAction={undefined}
                                action={action}
                                displayAsGroup={false}
                                shouldDisplayNewMarker={false}
                                isFirstVisibleReportAction={false}
                                isHarvestCreatedExpenseReport
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/created this report to hold/i)).toBeOnTheScreen();
            // When the original report is not loaded in Onyx, the link must fall back to "#<originalID>"
            // instead of rendering an empty hyperlink (regression guard for issue #90422).
            expect(screen.getByText(`#${ORIGINAL_REPORT_ID}`)).toBeOnTheScreen();
        });
        it('CREATED harvest renders the original report name when it is loaded in Onyx', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${HARVEST_REPORT_ID}`, {
                    origin: 'harvest',
                    originalID: ORIGINAL_REPORT_ID,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ORIGINAL_REPORT_ID}`, {
                    reportID: ORIGINAL_REPORT_ID,
                    reportName: 'Q1 Expenses',
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: HARVEST_REPORT_ID}}
                                parentReportAction={undefined}
                                transactionThreadReport={undefined}
                                action={action}
                                displayAsGroup={false}
                                shouldDisplayNewMarker={false}
                                isFirstVisibleReportAction={false}
                                isHarvestCreatedExpenseReport
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/created this report to hold/i)).toBeOnTheScreen();
            expect(screen.getByText('Q1 Expenses')).toBeOnTheScreen();
            expect(screen.queryByText(`#${ORIGINAL_REPORT_ID}`)).not.toBeOnTheScreen();
        });
        it('isWhisperActionTargetedToOthers returns null', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {whisperedTo: [99999]});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(actorEmail)).not.toBeOnTheScreen();
        });

        it('renders a whisper sent to the current user', async () => {
            // Given the current user is the account a comment is whispered to
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
            });
            await waitForBatchedUpdatesWithAct();
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {whisperedTo: [ACTOR_ACCOUNT_ID]});

            // When the whisper is rendered
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then it is shown, because the current user is its target
            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
        });

        it('isTripPreview + isThreadReportParentAction takes early return', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}tripReport1`, {
                    reportID: 'tripReport1',
                    type: CONST.REPORT.TYPE.CHAT,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW, {linkedReportID: 'tripReport1'});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={undefined}
                                transactionThreadReport={undefined}
                                parentReportAction={undefined}
                                action={action}
                                displayAsGroup={false}
                                shouldDisplayNewMarker={false}
                                isFirstVisibleReportAction={false}
                                isThreadReportParentAction
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('travel.tripSummary'))).toBeOnTheScreen();
        });
    });

});
