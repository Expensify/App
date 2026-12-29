import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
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
import type {IntegrationsMessageParams} from '@src/languages/params';
import type {TranslationPaths} from '@src/languages/types';
import * as ReportActionUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, DecisionName, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {OriginalMessage} from '@src/types/onyx/ReportAction';
import type ReportActionName from '@src/types/onyx/ReportActionName';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import {Linking, StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@react-navigation/native');

// Stub `@libs/actions/Link` without spreading `requireActual` — its transitive Navigation/ReportUtils
// chain races with the lightweight `useOnyx → SearchContext` import path and can hand consumers
// (e.g. AnchorRenderer) the real `openLink` reference before the mock factory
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

jest.mock('@pages/inbox/report/AnimatedEmptyStateBackground', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="animated-bg" />;
});

const ACTOR_ACCOUNT_ID = 123456789;
const actorEmail = 'test@test.com';

const createReportAction = (actionName: ReportActionName, originalMessageExtras: Partial<OriginalMessage<ReportActionName>> | IntegrationsMessageParams) =>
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

    function renderItemWithAction(action: ReportAction, isLatestConciergeFeedbackAction = false, report?: Report, isOnSearch = false) {
        return render(
            <ComposeProviders
                components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
            >
                <ScreenWrapper testID="test">
                    <PortalProvider>
                        <SearchScopeProvider isOnSearch={isOnSearch}>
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
                        </SearchScopeProvider>
                    </PortalProvider>
                </ScreenWrapper>
            </ComposeProviders>,
        );
    }

    describe('Image previews', () => {
        beforeEach(() => {
            jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.mocked(Navigation.navigate).mockRestore();
        });

        it.each([
            [CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE, false],
            [CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE, true],
            [CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, false],
            [CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, true],
        ] as const)('opens an image in %s with search scope %s', async (actionName, isOnSearch) => {
            // Given an image in a system message or chat comment, with only the action's report ID loaded
            const reportID = '67890';
            const source = 'https://example.com/photo.jpg';
            const html = `<img src="${source}" alt="photo" />`;
            const action = createReportAction(actionName, {result: {reconciled: true, messages: [html]}, label: 'Integration'});
            action.reportID = reportID;
            action.message = [{type: 'COMMENT', html, text: '[Attachment]'}];
            renderItemWithAction(action, false, undefined, isOnSearch);
            await waitForBatchedUpdatesWithAct();

            // When the visible image is pressed, without adding attachment context in the test wrapper
            fireEvent.press(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment')));

            // Then both message paths open the preview in their own scope, not an unrelated report
            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.REPORT_ATTACHMENTS.getRoute({
                    attachmentID: actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT ? `${action.reportActionID}_1` : undefined,
                    reportID: isOnSearch ? undefined : reportID,
                    reportActionID: action.reportActionID,
                    type: isOnSearch ? CONST.ATTACHMENT_TYPE.SEARCH : CONST.ATTACHMENT_TYPE.REPORT,
                    source,
                    isAuthTokenRequired: false,
                    originalFileName: 'photo.jpg',
                }),
            );
        });
    });

    describe('Bill Pay creation and submission history', () => {
        const processorAccountID = 456;

        it.each([
            [CONST.REPORT.ACTIONS.TYPE.CREATED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.CREATED, 0, 'Concierge'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, 0, 'Concierge'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, 0, 'Concierge'],
        ] as const)('credits %s to processor %s as %s', async (actionName, processor, actorName) => {
            // Given bill intake submits as the receiver, while the creation action records who created the bill.
            const senderAccountID = 321;
            const bill: Report = {
                reportID: '9876',
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: ACTOR_ACCOUNT_ID,
                managerID: 789,
                billSenderAccountID: senderAccountID,
            };
            const createdAction = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, processor ? {processor} : {}),
                reportActionID: '12344',
                reportID: bill.reportID,
                created: '2025-07-12 08:03:17.653',
            };
            const isCreation = actionName === CONST.REPORT.ACTIONS.TYPE.CREATED;
            const action = isCreation ? createdAction : {...createReportAction(actionName, {harvesting: true}), reportID: bill.reportID};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${bill.reportID}`, {[createdAction.reportActionID]: createdAction, [action.reportActionID]: action});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: 'Receiver'},
                    [senderAccountID]: {accountID: senderAccountID, displayName: 'Sender'},
                    [processorAccountID]: {accountID: processorAccountID, displayName: 'Tom Jones', login: 'tom@example.com'},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: 'concierge@expensify.com'},
                });
            });

            // When NewDot renders the event, including submissions saved with a harvest token.
            renderItemWithAction(action, false, bill);
            await waitForBatchedUpdatesWithAct();

            // Then each event shows only its own message and timestamp, with the creator instead of the token's owner.
            expect(screen.getByText(actorName)).toBeOnTheScreen();
            expect(screen.getByText(isCreation ? 'created this bill on behalf of Sender' : 'sent this bill to Receiver')).toBeOnTheScreen();
            expect(screen.queryByText(isCreation ? 'sent this bill to Receiver' : 'created this bill on behalf of Sender')).not.toBeOnTheScreen();
            expect(screen.getByText(DateUtils.datetimeToCalendarTime(CONST.LOCALES.EN, action.created, CONST.DEFAULT_TIME_ZONE.selected))).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('iou.automaticallySubmitted'))).not.toBeOnTheScreen();
        });

        it.each([
            [CONST.REPORT.ACTIONS.TYPE.CREATED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.CREATED, 0, 'Concierge'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, 0, 'Concierge'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, processorAccountID, 'Tom Jones'],
            [CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, 0, 'Concierge'],
        ] as const)('credits invoice action %s to processor %s as %s', async (actionName, processor, actorName) => {
            // Given the vendor submits the invoice to the receiver, while the creation action records who created the bill.
            const senderAccountID = 321;
            const invoice: Report = {
                reportID: '9877',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: senderAccountID,
                managerID: ACTOR_ACCOUNT_ID,
            };
            const createdAction = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, processor ? {processor} : {}),
                reportActionID: '12344',
                reportID: invoice.reportID,
                actorAccountID: senderAccountID,
                created: '2025-07-12 08:03:17.653',
            };
            const isCreation = actionName === CONST.REPORT.ACTIONS.TYPE.CREATED;
            const action = isCreation ? createdAction : {...createReportAction(actionName, {}), reportID: invoice.reportID, actorAccountID: senderAccountID};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${invoice.reportID}`, {billID: 9878});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoice.reportID}`, {[createdAction.reportActionID]: createdAction, [action.reportActionID]: action});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: 'Receiver'},
                    [senderAccountID]: {accountID: senderAccountID, displayName: 'Sender'},
                    [processorAccountID]: {accountID: processorAccountID, displayName: 'Tom Jones', login: 'tom@example.com'},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: 'concierge@expensify.com'},
                });
            });

            // When NewDot renders the invoice event.
            renderItemWithAction(action, false, invoice);
            await waitForBatchedUpdatesWithAct();

            // Then each event shows only its own message and timestamp, with the bill's creator instead of the vendor.
            expect(screen.getByText(actorName)).toBeOnTheScreen();
            expect(screen.getByText(isCreation ? 'created this invoice on behalf of Sender' : 'sent this invoice to Receiver')).toBeOnTheScreen();
            expect(screen.queryByText(isCreation ? 'sent this invoice to Receiver' : 'created this invoice on behalf of Sender')).not.toBeOnTheScreen();
            expect(screen.getByText(DateUtils.datetimeToCalendarTime(CONST.LOCALES.EN, action.created, CONST.DEFAULT_TIME_ZONE.selected))).toBeOnTheScreen();
        });

        it.each([
            [CONST.REPORT.TYPE.BILL, CONST.REPORT.ACTIONS.TYPE.CREATED, 'created this bill on behalf of sender1@sender.com'],
            [CONST.REPORT.TYPE.BILL, CONST.REPORT.ACTIONS.TYPE.SUBMITTED, 'sent this bill to receiver@receiver.com'],
            [CONST.REPORT.TYPE.INVOICE, CONST.REPORT.ACTIONS.TYPE.CREATED, 'created this invoice on behalf of sender1@sender.com'],
            [CONST.REPORT.TYPE.INVOICE, CONST.REPORT.ACTIONS.TYPE.SUBMITTED, 'sent this invoice to receiver@receiver.com'],
        ] as const)('uses the submission emails when personal details omit names for %s %s', async (type, actionName, message) => {
            // Given the API omits the other company's names and logins but includes both emails with the submission.
            const senderAccountID = 321;
            const isInvoice = type === CONST.REPORT.TYPE.INVOICE;
            const report: Report = {
                reportID: '9880',
                type,
                ownerAccountID: isInvoice ? senderAccountID : ACTOR_ACCOUNT_ID,
                managerID: ACTOR_ACCOUNT_ID,
                billSenderAccountID: isInvoice ? undefined : senderAccountID,
            };
            const createdAction = {...createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {}), reportActionID: '12344'};
            const submittedAction = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {to: 'receiver@receiver.com'}),
                submitterEmail: 'sender1@sender.com',
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`, isInvoice ? {billID: 9881} : {});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [submittedAction.reportActionID]: submittedAction,
                });
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID},
                    [senderAccountID]: {accountID: senderAccountID},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: CONST.EMAIL.CONCIERGE},
                });
            });

            // When the receiver opens the bill or the sender opens its invoice.
            renderItemWithAction(actionName === CONST.REPORT.ACTIONS.TYPE.CREATED ? createdAction : submittedAction, false, report);
            await waitForBatchedUpdatesWithAct();

            // Then the history names the participant from the submission rather than displaying Hidden.
            expect(screen.getByText('Concierge')).toBeOnTheScreen();
            expect(screen.getByText(message)).toBeOnTheScreen();
            expect(screen.queryByText(/on behalf of Hidden|sent this (bill|invoice) to Hidden/)).not.toBeOnTheScreen();
        });

        it('keeps the invoice submission receiver when the current manager changes', async () => {
            // Given the invoice now has a different manager from the account that received its submission.
            const currentManagerAccountID = 789;
            const invoice: Report = {reportID: '9882', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: 321, managerID: currentManagerAccountID};
            const action = {...createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {submittedTo: ACTOR_ACCOUNT_ID, to: 'receiver@receiver.com'}), actorAccountID: 321};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${invoice.reportID}`, {billID: 9883});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoice.reportID}`, {[action.reportActionID]: action});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: 'Original receiver'},
                    [currentManagerAccountID]: {accountID: currentManagerAccountID, displayName: 'Current manager'},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: CONST.EMAIL.CONCIERGE},
                });
            });

            // When the sender opens the invoice's submission history.
            renderItemWithAction(action, false, invoice);
            await waitForBatchedUpdatesWithAct();

            // Then the history names the account recorded on that submission, not the current manager.
            expect(screen.getByText('sent this invoice to Original receiver')).toBeOnTheScreen();
            expect(screen.queryByText('sent this invoice to Current manager')).not.toBeOnTheScreen();
        });

        it('keeps the usual wording on an invoice that is not linked to a bill', async () => {
            // Given an invoice that was sent without bill intake, so it has no linked bill.
            const senderAccountID = 321;
            const invoice: Report = {reportID: '9879', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: senderAccountID, managerID: ACTOR_ACCOUNT_ID};
            const action = {...createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {}), reportID: invoice.reportID, actorAccountID: senderAccountID};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoice.reportID}`, {[action.reportActionID]: action});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[senderAccountID]: {accountID: senderAccountID, displayName: 'Sender'}});
            });

            // When NewDot renders the invoice submission.
            renderItemWithAction(action, false, invoice);
            await waitForBatchedUpdatesWithAct();

            // Then the history keeps the vendor as the actor and doesn't use the Bill Pay wording.
            expect(screen.getByText('Sender')).toBeOnTheScreen();
            expect(screen.queryByText(/created this invoice on behalf of/)).not.toBeOnTheScreen();
            expect(screen.queryByText(/sent this invoice to/)).not.toBeOnTheScreen();
        });

        it.each([
            ['hides the inline report header when a single-expense bill uses table view', [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW], CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, false],
            ['shows the inline report header when a single-expense bill uses expense view', [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW], CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, true],
            ['shows the inline report header when the single-expense table view beta is off', [], CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, true],
        ] as const)('%s', async (_label, betas, viewPreference, shouldRenderHeader) => {
            // Given a bill with one transaction, where the table view renders its own report header above the action list.
            const senderAccountID = 321;
            const bill: Report = {
                reportID: '9884',
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: ACTOR_ACCOUNT_ID,
                managerID: 789,
                billSenderAccountID: senderAccountID,
            };
            const transaction = createMock<Transaction>({
                transactionID: '988401',
                reportID: bill.reportID,
            });
            const createdAction = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {}),
                reportActionID: '12344',
                reportID: bill.reportID,
                created: '2025-07-12 08:03:17.653',
            };
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [...betas]);
                await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, viewPreference);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${bill.reportID}`, {[createdAction.reportActionID]: createdAction});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: 'Receiver'},
                    [senderAccountID]: {accountID: senderAccountID, displayName: 'Sender'},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: CONST.EMAIL.CONCIERGE},
                });
            });

            // When NewDot renders the bill creation row with the selected table view preference.
            renderItemWithAction(createdAction, false, bill);
            await waitForBatchedUpdatesWithAct();

            // Then the bill creation history stays visible, while the inline report header appears only outside table view.
            expect(screen.getByText('created this bill on behalf of Sender')).toBeOnTheScreen();
            if (shouldRenderHeader) {
                expect(screen.getByTestId('animated-bg')).toBeOnTheScreen();
            } else {
                expect(screen.queryByTestId('animated-bg')).not.toBeOnTheScreen();
            }
        });

        it('keeps the inline report header for a single-expense invoice linked to a bill when table view is selected', async () => {
            // Given an invoice with one transaction linked to a bill, which stays in expense view even when the table view preference is enabled.
            const senderAccountID = 321;
            const invoice: Report = {
                reportID: '9885',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: senderAccountID,
                managerID: ACTOR_ACCOUNT_ID,
            };
            const transaction = createMock<Transaction>({
                transactionID: '988501',
                reportID: invoice.reportID,
            });
            const createdAction = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {}),
                reportActionID: '12344',
                reportID: invoice.reportID,
                actorAccountID: senderAccountID,
                created: '2025-07-12 08:03:17.653',
            };
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW]);
                await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${invoice.reportID}`, {billID: 9886});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoice.reportID}`, {[createdAction.reportActionID]: createdAction});
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: 'Receiver'},
                    [senderAccountID]: {accountID: senderAccountID, displayName: 'Sender'},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: CONST.EMAIL.CONCIERGE},
                });
            });

            // When NewDot renders the invoice creation row with the table view preference enabled.
            renderItemWithAction(createdAction, false, invoice);
            await waitForBatchedUpdatesWithAct();

            // Then both the inline report header and the invoice creation history stay visible.
            expect(screen.getByText('created this invoice on behalf of Sender')).toBeOnTheScreen();
            expect(screen.getByTestId('animated-bg')).toBeOnTheScreen();
        });
    });

    describe('Edited file attachments', () => {
        const attachmentURL = 'https://www.expensify.com/chat-attachments/12345/w_abc.csv';

        const renderComment = (html: string, text: string, isEdited = true) =>
            renderItemWithAction(
                createMock<ReportAction>({
                    ...createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {}),
                    message: [{type: 'COMMENT', html, text, isEdited}],
                }),
            );

        it('renders a renamed attachment as a named card with the edited label once the server dropped its source attribute', async () => {
            // Given an attachment-only comment renamed through an edit, as the server returns it
            // When the comment is rendered
            renderComment(`<a href="${attachmentURL}" data-attachment-id="1" target="_blank" rel="noreferrer noopener">renamed_file.csv</a>`, '[Attachment]');
            await waitForBatchedUpdatesWithAct();

            // Then the card carries the new name and the edited label is shown
            expect(screen.getByText('renamed_file.csv')).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('reportActionCompose.edited'))).toBeOnTheScreen();
        });

        it('shows the edited label for an attachment-only comment that still carries its source attribute', async () => {
            // Given an attachment-only comment edited while offline, whose optimistic html keeps the attachment attributes
            // When the comment is rendered
            renderComment(`<a href="${attachmentURL}" data-expensify-source="${attachmentURL}" data-attachment-id="1">offline_rename.csv</a>`, '[Attachment]');
            await waitForBatchedUpdatesWithAct();

            // Then the attachment path renders the card with the edited label
            expect(screen.getByText('offline_rename.csv')).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('reportActionCompose.edited'))).toBeOnTheScreen();
        });

        it('names the card from every text node when the label came back wrapped in emphasis', async () => {
            // Given a stored anchor whose underscored label was parsed into emphasis tags
            // When the comment is rendered
            renderComment(`<a href="${attachmentURL}" target="_blank" rel="noreferrer noopener"><em>n_d_m_t</em><em>ch</em>__<em>ng</em>.csv</a>`, 'n_d_m_tch__ng.csv', false);
            await waitForBatchedUpdatesWithAct();

            // Then the card still shows a name instead of an empty label
            expect(screen.getByText('n_d_m_tch__ng.csv')).toBeOnTheScreen();
        });

        it('keeps the text on both sides of a file when the comment was edited around it', async () => {
            // Given an edited comment with text before and after the file
            // When the comment is rendered
            renderComment(`Help<br /><br /><a href="${attachmentURL}" data-attachment-id="1" target="_blank" rel="noreferrer noopener">file.csv</a><br />Text`, 'Help\n\n[Attachment]\nText');
            await waitForBatchedUpdatesWithAct();

            // Then both text lines, the card and the edited label are all on screen
            expect(screen.getByText('Help')).toBeOnTheScreen();
            expect(screen.getByText('file.csv')).toBeOnTheScreen();
            expect(screen.getByText(/Text/)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('reportActionCompose.edited'))).toBeOnTheScreen();
        });

        it("shows a link the author pasted to an earlier message's attachment as a link", async () => {
            // Given a comment that is only a chat attachment URL the author pasted, which names the action that holds that file
            const pastedURL = 'https://www.expensify.com/chat-attachments/99999/w_other.jpg';

            // When the comment is rendered
            renderComment(`<a href="${pastedURL}" target="_blank" rel="noreferrer noopener">${pastedURL}</a>`, '[Attachment]', false);
            await waitForBatchedUpdatesWithAct();

            // Then the URL stays readable as a link instead of being drawn as this message's own file
            expect(screen.getByText(pastedURL)).toBeOnTheScreen();
        });

        it('shows an image the author linked from an attachment URL', async () => {
            // Given a comment written as a linked image, whose anchor holds no text to name a card with
            const pastedURL = 'https://www.expensify.com/chat-attachments/99999/w_other.jpg';

            // When the comment is rendered
            renderComment(`<a href="${pastedURL}"><img src="${pastedURL}" alt="photo" /></a>`, '[Attachment]', false);
            await waitForBatchedUpdatesWithAct();

            // Then the image is on screen rather than an empty card
            expect(screen.getByLabelText('photo')).toBeOnTheScreen();
        });

        it('shows a link to another host as a link even when it carries an attachment ID', async () => {
            // Given a stored comment whose link points off our attachment host but kept an attachment ID
            const foreignURL = 'https://example.com/chat-attachments/1/invoice.csv';

            // When the comment is rendered
            renderComment(`See <a href="${foreignURL}" data-attachment-id="1" target="_blank" rel="noreferrer noopener">invoice.csv</a>`, 'See invoice.csv');
            await waitForBatchedUpdatesWithAct();

            // Then it is a plain link rather than a file card, which would download it with the viewer's auth token
            expect(screen.getByLabelText(foreignURL)).toBeOnTheScreen();
            expect(screen.queryByLabelText('invoice.csv')).toBeNull();
        });

        it('shows a link on our attachment host with an attachment ID as a file card', async () => {
            // Given the same shape on our own attachment host
            // When the comment is rendered
            renderComment(`See <a href="${attachmentURL}" data-attachment-id="1" target="_blank" rel="noreferrer noopener">invoice.csv</a>`, 'See invoice.csv');
            await waitForBatchedUpdatesWithAct();

            // Then it is drawn as the file card it is
            expect(screen.getByLabelText('invoice.csv')).toBeOnTheScreen();
        });

        it('shows a linked image whose anchor kept the attachment ID of the file it used to name', async () => {
            // Given a comment edited into an image linked to another message's file, which the server returns with the
            // attachment ID of the original file still on the anchor
            const otherFileURL = 'https://www.expensify.com/chat-attachments/99999/w_other.csv';
            const imageURL = 'https://www.expensify.com/chat-attachments/12345/w_photo.jpg';

            // When the comment is rendered
            renderComment(`Test <a href="${otherFileURL}" data-attachment-id="1" target="_blank" rel="noreferrer noopener"><img src="${imageURL}" alt="preview" /></a>`, 'Test [Attachment]');
            await waitForBatchedUpdatesWithAct();

            // Then the image is on screen rather than an empty card
            expect(screen.getByLabelText('preview')).toBeOnTheScreen();
        });
    });

    describe('Automatic actions', () => {
        const testCases = [
            {
                testTitle: 'APPROVED action via workspace rules',
                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                originalMessageExtras: {automaticAction: true},
                translationKey: 'iou.automaticallyApproved',
            },
            {
                testTitle: 'FORWARDED action via workspace rules',
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                originalMessageExtras: {automaticAction: true},
                translationKey: 'iou.automaticallyForwarded',
            },
            {
                testTitle: 'SUBMITTED action via harvesting',
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                originalMessageExtras: {harvesting: true},
                translationKey: 'iou.automaticallySubmitted',
            },
            {
                testTitle: 'SUBMITTED_AND_CLOSED action via harvesting',
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
                originalMessageExtras: {harvesting: true},
                translationKey: 'iou.automaticallySubmitted',
            },
        ] satisfies Array<{
            testTitle: string;
            actionName: ReportActionName;
            originalMessageExtras: Partial<OriginalMessage<ReportActionName>>;
            translationKey: TranslationPaths;
        }>;

        const parseTextWithTrailingLink = (translatedText: string) => {
            const match = translatedText.match(/^(.*?)(<a[^>]*>)(.*?)(<\/a>)$/);
            if (!match) {
                return null;
            }
            const [, textBeforeLink, , linkText] = match;
            return {textBeforeLink, linkText};
        };

        it.each(testCases)('$testTitle', async ({actionName, originalMessageExtras, translationKey}) => {
            const action = createReportAction(actionName, originalMessageExtras);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(CONST.CONCIERGE_DISPLAY_NAME)).toBeOnTheScreen();
            const parsedText = parseTextWithTrailingLink(translateLocal(translationKey));
            if (!parsedText) {
                throw new Error('Text cannot be parsed, translation failed');
            }

            const {textBeforeLink, linkText} = parsedText;
            expect(screen.getByText(textBeforeLink)).toBeOnTheScreen();
            expect(screen.getByText(linkText)).toBeOnTheScreen();
        });

        it('APPROVED action via workspace rules shows Explain when reasoning is present', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.APPROVED, {
                automaticAction: true,
                reasoning: 'This report met the workspace auto-approval criteria.',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });

        it('APPROVED action via workspace rules does not show Explain when reasoning is absent', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.APPROVED, {automaticAction: true});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('Explain')).not.toBeOnTheScreen();
        });

        it('CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS, {originalID: 'original-report-id'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/created this report for any held expenses from/)).toBeOnTheScreen();
        });
    });

    describe('Manual actions', () => {
        it('APPROVED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.APPROVED, {automaticAction: false});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.approvedMessage'))).toBeOnTheScreen();
        });

        it('FORWARDED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.FORWARDED, {automaticAction: false});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.forwarded'))).toBeOnTheScreen();
        });

        it('FORWARDED action with memo', async () => {
            const memo = 'Testing approval memo';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.FORWARDED, {automaticAction: false, message: memo});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.forwarded', memo))).toBeOnTheScreen();
        });

        it('SUBMITTED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {harvesting: false});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.submitted'))).toBeOnTheScreen();
        });

        it('SUBMITTED action with memo', async () => {
            const memo = 'memo message';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {harvesting: false, message: memo});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.submitted', memo))).toBeOnTheScreen();
        });

        it('SUBMITTED_AND_CLOSED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, {harvesting: false});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.submitted'))).toBeOnTheScreen();
        });
    });

    describe('Policy log actions', () => {
        it('CORPORATE_FORCE_UPGRADE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE, {automaticAction: false});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(Parser.htmlToText(translateLocal('workspaceActions.forcedCorporateUpgrade')))).toBeOnTheScreen();
        });

        it('UPDATE_CUSTOM_TAX_NAME action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME, {oldName: 'Sales Tax', newName: 'VAT'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('changed the custom tax name to "VAT" (previously "Sales Tax")')).toBeOnTheScreen();
        });

        it('UPDATE_CURRENCY_DEFAULT_TAX action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX, {oldName: 'Standard Rate', newName: 'Reduced Rate'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('changed the workspace currency default tax rate to "Reduced Rate" (previously "Standard Rate")')).toBeOnTheScreen();
        });

        it('UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX, {oldName: 'Foreign Tax (15%)', newName: 'Foreign Tax (10%)'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('changed the foreign currency default tax rate to "Foreign Tax (10%)" (previously "Foreign Tax (15%)")')).toBeOnTheScreen();
        });

        it('ADD_CARD_FEED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED, {feedName: 'Visa Commercial'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('added card feed "Visa Commercial"')).toBeOnTheScreen();
        });

        it('DELETE_CARD_FEED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED, {feedName: 'Amex Corporate'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('removed card feed "Amex Corporate"')).toBeOnTheScreen();
        });

        it('RENAME_CARD_FEED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED, {oldName: 'Old Feed', newName: 'New Feed'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('renamed card feed to "New Feed" (previously "Old Feed")')).toBeOnTheScreen();
        });

        it('ASSIGN_COMPANY_CARD action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD, {email: 'user@example.com', feedName: 'US Bank', cardLastFour: '1234'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('assigned user@example.com "US Bank" company card ending in 1234')).toBeOnTheScreen();
        });

        it('UNASSIGN_COMPANY_CARD action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD, {email: 'user@example.com', feedName: 'US Bank', cardLastFour: '5678'});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('unassigned user@example.com "US Bank" company card ending in 5678')).toBeOnTheScreen();
        });

        it('UPDATE_CARD_FEED_LIABILITY action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY, {
                feedName: 'Visa Commercial',
                liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.ALLOW,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('enabled cardholders to delete card transactions for card feed "Visa Commercial"')).toBeOnTheScreen();
        });

        it('UPDATE_CARD_FEED_STATEMENT_PERIOD action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD, {
                feedName: 'Visa Commercial',
                statementPeriodEndDay: '15',
                previousStatementPeriodEndDay: '20',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText('changed card feed "Visa Commercial" statement period end day to "15" (previously "20")')).toBeOnTheScreen();
        });
    });

    describe('DEW (Dynamic External Workflow) actions', () => {
        it('should display DEW queued message for pending SUBMITTED action when policy has DEW enabled and offline', async () => {
            // Given a SUBMITTED action with pendingAction on a policy with DEW (Dynamic External Workflow) enabled
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {harvesting: false});
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

            const dewPolicy = {
                id: 'testPolicy',
                name: 'Test DEW Policy',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            } as const;

            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}testPolicy`, dewPolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}testReport`, reportMetadata);
            });
            await waitForBatchedUpdatesWithAct();

            // When the ReportActionItem is rendered with the pending SUBMITTED action while offline
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'testPolicy'}}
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

            // Then it should display the DEW queued message because submission is pending via external workflow while offline
            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.queuedToSubmitViaDEW'))).toBeOnTheScreen();
        });

        it('should display standard submitted message for pending SUBMITTED action when policy does not have DEW enabled', async () => {
            // Given a SUBMITTED action with pendingAction on a policy with basic approval mode (no DEW)
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {harvesting: false});
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

            const basicPolicy = {
                id: 'testPolicy',
                name: 'Test Basic Policy',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            } as const;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}testPolicy`, basicPolicy);
            });
            await waitForBatchedUpdatesWithAct();

            // When the ReportActionItem is rendered with the pending SUBMITTED action
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'testPolicy'}}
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

            // Then it should display the standard submitted message and not the DEW queued message
            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.submitted'))).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('iou.queuedToSubmitViaDEW'))).not.toBeOnTheScreen();
        });

        it('should display DEW queued message for pending APPROVED action when policy has DEW enabled', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.APPROVED, {automaticAction: false});
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

            const dewPolicy = {
                id: 'testPolicy',
                name: 'Test DEW Policy',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            } as const;

            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}testPolicy`, dewPolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}testReport`, reportMetadata);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'testPolicy'}}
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

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('iou.queuedToApproveViaDEW'))).toBeOnTheScreen();
        });

        it('should display submitted without memo for SUBMITTED action on DEW policy that is not pending', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {harvesting: false, message: 'my memo'});

            const dewPolicy = {
                id: 'testPolicy',
                name: 'Test DEW Policy',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            } as const;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}testPolicy`, dewPolicy);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'testPolicy'}}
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

            expect(screen.getByText(actorEmail)).toBeOnTheScreen();
            // DEW policy should show submitted without the memo (memo is shown in the Concierge action)
            expect(screen.getByText(translateLocal('iou.submitted'))).toBeOnTheScreen();
            expect(screen.queryByText('my memo')).not.toBeOnTheScreen();
        });

        it('CLOSED action with amount (MARK_AS_CLOSED) renders submitted message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CLOSED, {amount: 5000});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('iou.submitted'))).toBeOnTheScreen();
        });
    });

    describe('Followup list buttons', () => {
        it('should display followup buttons when message contains unresolved followup-list', async () => {
            const followupQuestion1 = 'How do I set up QuickBooks?';
            const followupQuestion2 = 'What is the Expensify Card cashback?';

            const action = {
                reportActionID: '12345',
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                created: '2025-07-12 09:03:17.653',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                automatic: false,
                shouldShow: true,
                avatar: '',
                person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
                message: [
                    {
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        html: `<p>Here is some helpful information.</p>
<followup-list>
  <followup><followup-text>${followupQuestion1}</followup-text></followup>
  <followup><followup-text>${followupQuestion2}</followup-text></followup>
</followup-list>`,
                        text: 'Here is some helpful information.',
                    },
                ],
                originalMessage: {},
            } as ReportAction;

            const report = {
                reportID: 'testReport',
                type: CONST.REPORT.TYPE.CHAT,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[action.reportActionID]: action});
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Verify followup buttons are displayed
            expect(screen.getByText(followupQuestion1)).toBeOnTheScreen();
            expect(screen.getByText(followupQuestion2)).toBeOnTheScreen();
        });

        it('should not display followup buttons when followup-list is resolved (has selected attribute)', async () => {
            const followupQuestion = 'How do I set up QuickBooks?';

            const action = {
                reportActionID: '12345',
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                created: '2025-07-12 09:03:17.653',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                automatic: false,
                shouldShow: true,
                avatar: '',
                person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
                message: [
                    {
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        html: `<p>Here is some helpful information.</p>
<followup-list selected>
  <followup><followup-text>${followupQuestion}</followup-text></followup>
</followup-list>`,
                        text: 'Here is some helpful information.',
                    },
                ],
                originalMessage: {},
            } as ReportAction;

            const report = {
                reportID: 'testReport',
                type: CONST.REPORT.TYPE.CHAT,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[action.reportActionID]: action});
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Verify followup buttons are NOT displayed (resolved state)
            expect(screen.queryByText(followupQuestion)).not.toBeOnTheScreen();
        });
    });

    describe('Reimbursed actions', () => {
        it('REIMBURSED action from OldDot should display the message', async () => {
            // Given a REIMBURSED action without isNewDot flag (created from OldDot)
            const action = {
                reportActionID: '12345',
                actorAccountID: ACTOR_ACCOUNT_ID,
                created: '2025-07-12 09:03:17.653',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                automatic: false,
                shouldShow: true,
                avatar: '',
                person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
                message: [{type: 'COMMENT', html: 'Reimbursed via ACH', text: 'Reimbursed via ACH'}],
                originalMessage: {},
            } as ReportAction;

            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then the action message should be displayed
            expect(screen.getByText('Reimbursed via ACH')).toBeOnTheScreen();
        });

        it('MARKED_REIMBURSED action from OldDot should display the message', async () => {
            // Given a MARKED_REIMBURSED action without isNewDot flag (created from OldDot)
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then the action message should be displayed
            expect(screen.getByText(translateLocal('iou.paidElsewhere'))).toBeOnTheScreen();
        });

        it('does not show Explain link when action has no reasoning', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSED, {
                paymentMethod: 'ACH',
                creditBankAccountLast4: '1234',
            });

            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('Explain')).not.toBeOnTheScreen();
        });

        it('shows Explain link when action has reasoning, with no double period', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSED, {
                paymentMethod: 'ACH',
                creditBankAccountLast4: '1234',
                reasoning: 'The withdrawal account is outside the United States, so the payment was routed through Corpay.',
            });

            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Explain')).toBeOnTheScreen();
            expect(document.body.textContent).not.toMatch(/\.\.\s*Explain/);
        });
    });

    describe('Modified expense message', () => {
        it('MODIFIED_EXPENSE with policyRulesModifiedFields renders billable message and workspace rules link', async () => {
            const policyID = 'policy123';

            // Set up policy in Onyx so ModifiedExpenseContent self-subscribes to it
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    id: policyID,
                    name: 'Test Policy',
                });
            });

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                policyID,
                policyRulesModifiedFields: {billable: true},
            });

            const report = {
                reportID: 'testReport',
                type: CONST.REPORT.TYPE.CHAT,
                policyID,
            };

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Verify the message content includes the "billable" modification
            expect(screen.getByText(/billable/)).toBeOnTheScreen();

            // Verify the workspace rules link is rendered and clickable
            const workspaceRulesLink = screen.getByText('workspace rules');
            expect(workspaceRulesLink).toBeOnTheScreen();

            const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
            try {
                fireEvent.press(workspaceRulesLink);

                // Without areRulesEnabled on policy, the link points to the help URL, which opens like any public link in chat
                expect(openURL).toHaveBeenCalledTimes(1);
                expect(openURL).toHaveBeenCalledWith(CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL);
            } finally {
                openURL.mockRestore();
            }
        });
    });

    describe('MOVED_TRANSACTION action', () => {
        const FROM_REPORT_ID = '100';
        const TO_REPORT_ID = '200';

        beforeEach(async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FROM_REPORT_ID}`, {
                    reportID: FROM_REPORT_ID,
                    reportName: 'Source Report',
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TO_REPORT_ID}`, {
                    reportID: TO_REPORT_ID,
                    reportName: 'Destination Report',
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('renders plain message without Explain link when action has no reasoning', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION, {
                fromReportID: FROM_REPORT_ID,
                toReportID: TO_REPORT_ID,
            });

            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // The moved transaction message should be displayed
            expect(screen.getByText(/moved this expense/)).toBeOnTheScreen();

            // The "Explain" link should NOT be present
            expect(screen.queryByText('Explain')).not.toBeOnTheScreen();
        });

        it('renders Explain link when action has reasoning', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION, {
                fromReportID: FROM_REPORT_ID,
                toReportID: TO_REPORT_ID,
                reasoning: 'This expense violated the max amount rule.',
            });

            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // The moved transaction message should be displayed
            expect(screen.getByText(/moved this expense/)).toBeOnTheScreen();

            // The "Explain" link should be present
            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });
    });

    describe('Single translated message actions', () => {
        const simpleTranslationCases = [
            {
                testTitle: 'HOLD action',
                actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
                translationKey: 'iou.heldExpense' as TranslationPaths,
            },
            {
                testTitle: 'UNHOLD action',
                actionName: CONST.REPORT.ACTIONS.TYPE.UNHOLD,
                translationKey: 'iou.unheldExpense' as TranslationPaths,
            },
            {
                testTitle: 'RETRACTED action',
                actionName: CONST.REPORT.ACTIONS.TYPE.RETRACTED,
                translationKey: 'iou.retracted' as TranslationPaths,
            },
            {
                testTitle: 'REOPENED action',
                actionName: CONST.REPORT.ACTIONS.TYPE.REOPENED,
                translationKey: 'iou.reopened' as TranslationPaths,
            },
            {
                testTitle: 'REJECTEDTRANSACTION_THREAD action',
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTEDTRANSACTION_THREAD,
                translationKey: 'iou.reject.reportActions.rejectedExpense' as TranslationPaths,
            },
            {
                testTitle: 'REJECTED_TRANSACTION_MARKASRESOLVED action',
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED_TRANSACTION_MARKASRESOLVED,
                translationKey: 'iou.reject.reportActions.markedAsResolved' as TranslationPaths,
            },
            {
                testTitle: 'MERGED_WITH_CASH_TRANSACTION action',
                actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_WITH_CASH_TRANSACTION,
                translationKey: 'systemMessage.mergedWithCashTransaction' as TranslationPaths,
            },
            {
                testTitle: 'RESOLVED_DUPLICATES action',
                actionName: CONST.REPORT.ACTIONS.TYPE.RESOLVED_DUPLICATES,
                translationKey: 'violations.resolvedDuplicates' as TranslationPaths,
            },
            {
                testTitle: 'UNAPPROVED action',
                actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
                translationKey: 'iou.unapproved' as TranslationPaths,
            },
            {
                testTitle: 'REJECTED action',
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                translationKey: 'iou.rejectedThisReport' as TranslationPaths,
            },
            {
                testTitle: 'ROOM_CHANGE_LOG.LEAVE_ROOM action',
                actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM,
                translationKey: 'report.actions.type.leftTheChat' as TranslationPaths,
            },
        ];

        it.each(simpleTranslationCases)('$testTitle', async ({actionName, translationKey}) => {
            const action = createReportAction(actionName, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal(translationKey))).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action shows submitter message when current user is the expense submitter', async () => {
            const parentReportID = 'parentReport1';
            const parentReportActionID = 'iouAction1';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: ACTOR_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport1', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {});

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('violations.smartscanFailed', {canEdit: true}))).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action shows non-submitter message when current user is not the expense submitter', async () => {
            const parentReportID = 'parentReport2';
            const parentReportActionID = 'iouAction2';
            const OTHER_ACCOUNT_ID = 999999;

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: OTHER_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport2', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {});

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('violations.smartscanFailed', {canEdit: false}))).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action shows Explain link when action has reasoning (submitter)', async () => {
            const parentReportID = 'parentReport3';
            const parentReportActionID = 'iouAction3';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: ACTOR_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport3', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {
                reasoning: "The date couldn't be read from this receipt.",
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('violations.smartscanFailed', {canEdit: true}))).toBeOnTheScreen();
            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action shows Explain link when action has reasoning (non-submitter)', async () => {
            // Guards both canEdit branches: the Explain affordance must render regardless of
            // whether the viewer is the submitter, because hasReasoning() is independent of canEdit.
            const parentReportID = 'parentReport4';
            const parentReportActionID = 'iouAction4';
            const OTHER_ACCOUNT_ID = 999999;

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: OTHER_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport4', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {
                reasoning: "The merchant couldn't be read from this receipt.",
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('violations.smartscanFailed', {canEdit: false}))).toBeOnTheScreen();
            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action does not show Explain link when action has no reasoning (backward compat)', async () => {
            // Backward-compat guard: pre-Auth-21123 actions had no `reasoning` field on originalMessage.
            // Those actions must continue to render the plain message with no inline Explain affordance.
            const parentReportID = 'parentReport5';
            const parentReportActionID = 'iouAction5';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: ACTOR_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport5', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {});

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('violations.smartscanFailed', {canEdit: true}))).toBeOnTheScreen();
            expect(screen.queryByText('Explain')).not.toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action with missingFields and reasoning shows field-specific message plus Explain', async () => {
            const parentReportID = 'parentReport6';
            const parentReportActionID = 'iouAction6';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: ACTOR_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport6', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {
                missingFields: ['merchant', 'date'],
                reasoning: 'The merchant and date could not be read from this receipt.',
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Partial match because the WithExplain branch strips the trailing period
            // before the AskToExplain link suffix is rendered into a separate text node.
            expect(screen.getByText(/missing merchant and date/)).toBeOnTheScreen();
            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });

        it('RECEIPT_SCAN_FAILED action with reasoning does not produce double period before Explain', async () => {
            const parentReportID = 'parentReport7';
            const parentReportActionID = 'iouAction7';

            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [parentReportActionID]: {
                        reportActionID: parentReportActionID,
                        actorAccountID: ACTOR_ACCOUNT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-07-12 09:03:17.653',
                        message: [{type: 'COMMENT', html: '', text: ''}],
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const report = {reportID: 'scanReport7', parentReportID, parentReportActionID};
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED, {
                missingFields: ['amount'],
                reasoning: "The amount couldn't be read from this receipt.",
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // The rendered text must not contain ".." before "Explain"
            expect(screen.getByText('Explain')).toBeOnTheScreen();
            expect(document.body.textContent).not.toMatch(/\.\.\s*Explain/);
        });

        it('HOLD_COMMENT action renders via ReportActionItemBasicMessage', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.HOLD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'Hold reason text', text: 'Hold reason text'}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            const textElement = screen.getByText('Hold reason text');
            expect(textElement).toBeOnTheScreen();
            // HOLD_COMMENT renders via ReportActionItemBasicMessage which applies colorMuted (textSupporting)
            expect(textElement).toHaveStyle({color: colors.productDark800});
        });

        it('AGENT_PROMPT_UPDATED action shows the modifier and prompt diff', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED, {
                previousPrompt: 'Categorize coffee as Meals.',
                newPrompt: 'Categorize coffee as Meals and taxi trips as Travel.',
                updatedByAccountID: ACTOR_ACCOUNT_ID,
                updatedBy: actorEmail,
            });
            action.message = [];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('mention-user')).toHaveTextContent(`@${actorEmail}`);
            const promptDiff = ` updated this agent's instructions.\nPrevious instructions:\nCategorize coffee as Meals.\nNew instructions:\nCategorize coffee as Meals and taxi trips as Travel.`;
            expect(screen.getByText(promptDiff)).toBeOnTheScreen();
            expect(
                screen.getByLabelText(
                    /test@test\.com updated this agent's instructions\.[\s\S]*Previous instructions:[\s\S]*Categorize coffee as Meals\.[\s\S]*New instructions:[\s\S]*taxi trips as Travel\./,
                ),
            ).toBeOnTheScreen();
        });

        it('names a user mention by its visible text rather than by its profile route', async () => {
            // Given an action whose message mentions a user by account ID
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED, {
                previousPrompt: 'Categorize coffee as Meals.',
                newPrompt: 'Categorize coffee as Meals and taxi trips as Travel.',
                updatedByAccountID: ACTOR_ACCOUNT_ID,
                updatedBy: actorEmail,
            });
            action.message = [];

            // When the action renders
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then the mention link is announced as the mention the user sees, since a route path means nothing when read aloud
            expect(screen.getByLabelText(`@${actorEmail}`)).toBeOnTheScreen();
            expect(screen.queryByLabelText(new RegExp(`/a/${ACTOR_ACCOUNT_ID}`))).toBeNull();
        });

        it('DELETED_TRANSACTION action shows deleted transaction message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION, {
                amount: 1500,
                currency: 'USD',
                merchant: 'Uber',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/deleted/i)).toBeOnTheScreen();
        });

        it('UNDELETED_TRANSACTION action shows undeleted transaction message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION, {
                fromReportID: '123',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/undeleted/i)).toBeOnTheScreen();
        });

        it('MARKED_REIMBURSED action from OldDot shows reimbursement message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, {
                isNewDot: false,
                message: '',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/marked as paid/i)).toBeOnTheScreen();
        });

        it('DISMISSED_VIOLATION action shows violation message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION, {
                reason: 'manual',
                violationName: 'rter',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('marked this receipt as cash')).toBeOnTheScreen();
        });

        it('DEMOTED_FROM_WORKSPACE action shows demotion message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.DEMOTED_FROM_WORKSPACE, {
                policyName: 'Acme Corp',
                oldRole: 'admin',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Acme Corp/)).toBeOnTheScreen();
        });

        it('ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL action shows approval message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL, {
                amount: 5000,
                currency: 'USD',
                merchant: 'Amazon',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Amazon/)).toBeOnTheScreen();
        });

        it('ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL action shows the declined transaction message', async () => {
            // Given a Concierge message about a transaction declined on suspicion of fraud
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL, {
                transactionID: '1',
                amount: 4000,
                currency: 'USD',
                merchant: 'Amazon',
                created: '2026-11-03 10:00:00',
                lastFourPAN: '1234',
                cardID: 1,
            });

            // When the message is rendered in the chat
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then it names the merchant and amount and says why the transaction was declined, so the user knows what to review
            expect(screen.getByText('A transaction from Amazon ($40.00) has been declined due to fraud suspicion.')).toBeOnTheScreen();
        });
    });

    describe('IOU PAY actions', () => {
        it('IOU PAY with ELSEWHERE payment type', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('iou.paidElsewhere'))).toBeOnTheScreen();
        });

        it('IOU PAY with Expensify payment type (manual)', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                automaticAction: false,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('iou.paidWithExpensify'))).toBeOnTheScreen();
        });

        it('IOU PAY with automatic Expensify payment', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                automaticAction: true,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/paid with Expensify/i)).toBeOnTheScreen();
        });

        it('IOU PAY through Wise links to the payment details', async () => {
            // Given a bank account payment that Wise has created the transfer for, so the backend added its final amounts
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
                creditedAmount: 7743,
                creditedCurrency: CONST.CURRENCY.GBP,
                fee: 129,
                rate: 0.7743,
                debitedAmount: 10129,
            });

            // When the paid message is rendered in its report
            renderItemWithAction(action, false, createMock<Report>({reportID: '1'}));
            await waitForBatchedUpdatesWithAct();

            // Then View details follows it, since the payment details have every amount to show
            expect(screen.getByText(translateLocal('iou.viewDetails'))).toBeOnTheScreen();
        });

        it('IOU PAY through Corpay has no link to the payment details', async () => {
            // Given a cross-border payment with only the employee's amount and currency, as Corpay records it
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
                creditedAmount: 7743,
                creditedCurrency: CONST.CURRENCY.GBP,
            });

            // When the paid message is rendered in its report
            renderItemWithAction(action, false, createMock<Report>({reportID: '1'}));
            await waitForBatchedUpdatesWithAct();

            // Then the message shows without View details, since there are no fees or rate to show behind it
            expect(screen.getByText(/paid £77.43/i)).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('iou.viewDetails'))).toBeNull();
        });
    });

    describe('Reimbursement actions', () => {
        it('REIMBURSEMENT_DEQUEUED with admin cancellation shows admin canceled message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED, {
                cancellationReason: CONST.REPORT.CANCEL_PAYMENT_REASONS.ADMIN,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // "canceled the payment"
            expect(screen.getByText(translateLocal('iou.adminCanceledRequest'))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_DEQUEUED without admin cancellation shows amount and submitter', async () => {
            const ownerAccountID = ACTOR_ACCOUNT_ID;
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED, {
                amount: 5000,
                currency: 'USD',
            });
            const report = {
                reportID: 'testReport',
                ownerAccountID,
            };

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // "canceled the $50.00 payment, because test@test.com did not enable their Expensify Wallet within 30 days"
            expect(screen.getByText(/canceled the \$50\.00 payment/)).toBeOnTheScreen();
        });
    });

    describe('Workspace change log - members and integrations', () => {
        it('CORPORATE_UPGRADE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('workspaceActions.upgradedWorkspace'))).toBeOnTheScreen();
        });

        it('TEAM_DOWNGRADE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.TEAM_DOWNGRADE, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('workspaceActions.downgradedWorkspace'))).toBeOnTheScreen();
        });

        it('IMPORT_TAGS action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_TAGS, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('workspaceActions.importTags'))).toBeOnTheScreen();
        });

        it('DELETE_ALL_TAGS action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_ALL_TAGS, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('workspaceActions.deletedAllTags'))).toBeOnTheScreen();
        });

        it('ADD_EMPLOYEE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE, {
                email: 'user@example.com',
                role: 'user',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/user@example\.com/)).toBeOnTheScreen();
        });

        it('DELETE_EMPLOYEE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE, {
                email: 'removed@example.com',
                role: 'user',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/removed@example\.com/)).toBeOnTheScreen();
        });

        it('ADD_INTEGRATION action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_INTEGRATION, {
                connectionName: 'quickbooksOnline',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/QuickBooks Online/)).toBeOnTheScreen();
        });

        it('DELETE_INTEGRATION action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION, {
                connectionName: 'xero',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Xero/)).toBeOnTheScreen();
        });

        it('UPDATE_NAME action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME, {
                oldName: 'Old Workspace',
                newName: 'New Workspace',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/New Workspace/)).toBeOnTheScreen();
        });

        it('UPDATE_CURRENCY action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY, {
                oldCurrency: 'USD',
                newCurrency: 'EUR',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/EUR/)).toBeOnTheScreen();
        });

        it('ADD_TAX action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX, {
                taxName: 'VAT 20%',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/VAT 20%/)).toBeOnTheScreen();
        });

        it('UPDATE_AUDIT_RATE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUDIT_RATE, {
                oldAuditRate: 0.1,
                newAuditRate: 0.25,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/25%/)).toBeOnTheScreen();
        });

        it('LEAVE_ROOM action via policy change log', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('report.actions.type.leftTheChat'))).toBeOnTheScreen();
        });
    });

    describe('System notification actions', () => {
        it('MOVED action renders moved message', async () => {
            // Seed the destination policy locally so the message is computed live (the member scenario).
            // Without a local policy, getMovedActionMessage falls back to the stored action HTML.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
                    id: 'policy1',
                    name: 'Test Workspace',
                });
            });

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.MOVED, {
                toPolicyID: 'policy1',
                newParentReportID: 'report2',
                movedReportID: 'report3',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/moved this/i)).toBeOnTheScreen();
        });

        it('UNREPORTED_TRANSACTION action renders moved expense message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/moved this expense/i)).toBeOnTheScreen();
        });

        it('INTEGRATION_SYNC_FAILED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED, {
                label: 'QuickBooks Online',
                errorMessage: 'Token expired',
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'pol123'}}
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

            expect(screen.getByText(/QuickBooks Online/)).toBeOnTheScreen();
        });

        it('INTEGRATION_SYNC_FAILED action lets an unbreakable token in the error wrap instead of overflowing', async () => {
            // Given a sync failure whose error names an address long enough to exceed the RHP message column
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED, {
                label: 'QuickBooks Online',
                errorMessage: 'We were unable to find a vendor/supplier for applausetester+bp3108od@applause.expensifail.com',
            });
            let renderHTMLStyle: ReturnType<typeof useThemeStyles>['renderHTML'] | undefined;
            function StyleProbe() {
                renderHTMLStyle = useThemeStyles().renderHTML;
                return null;
            }

            // When the action renders through the children branch of ReportActionItemBasicMessage
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <StyleProbe />
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID: 'pol123'}}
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

            // Then a wrapper carries the wrapping styles, which the children branch gets from nowhere else.
            // `styles.renderHTML` also holds wordBreak/whiteSpace, but both resolve to {} under the native
            // style variants Jest loads, so the width constraint is all that is observable here.
            const ancestorStyles: unknown[] = [];
            let ancestor = screen.getByText(/there was a problem syncing with/).parent;
            while (ancestor) {
                ancestorStyles.push(StyleSheet.flatten(ancestor.props.style));
                ancestor = ancestor.parent;
            }
            expect(ancestorStyles).toEqual(expect.arrayContaining([StyleSheet.flatten(renderHTMLStyle)]));
        });

        it('INTEGRATION_SYNC_FAILED action keeps the stored IES label after switching to QBO', async () => {
            const policyID = 'iesPolicy';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    id: policyID,
                    connections: {
                        quickbooksOnline: {
                            config: {
                                credentials: {
                                    scope: 'com.intuit.quickbooks.accounting',
                                },
                            },
                        },
                    },
                });
            });
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED, {
                label: CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE,
                errorMessage: 'Token expired',
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', policyID}}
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

            expect(screen.getByText(/Intuit Enterprise Suite/)).toBeOnTheScreen();
            expect(screen.queryByText(/QuickBooks Online/)).not.toBeOnTheScreen();
        });

        it('COMPANY_CARD_CONNECTION_BROKEN action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN, {
                feedName: 'Chase Visa',
                policyID: 'pol123',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Chase Visa/)).toBeOnTheScreen();
        });

        it('COMPANY_CARD_CONNECTION_BROKEN_30_DAYS action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS, {
                feedName: 'Chase Visa',
                policyID: 'pol123',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/Chase Visa connection has been broken for 30 days/)).toBeOnTheScreen();
        });

        it('COMPANY_CARD_CONNECTION_BROKEN_30_DAYS action shows the bank name when the feed has no custom name', async () => {
            // Given a reminder for a feed that had no custom name, so the saved feed name is the bank itself
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS, {
                feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                policyID: 'pol123',
            });

            // When the reminder is shown
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then it names the feed the way the company cards page does, not by the bank
            expect(screen.getByText(/The Chase connection has been broken for 30 days/)).toBeOnTheScreen();
            expect(screen.queryByText(/oauth\.chase\.com/)).not.toBeOnTheScreen();
        });

        it('COMPANY_CARD_CONSENT_EXPIRING action', async () => {
            // Given an upcoming consent-expiry warning for an Amex company card feed
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING, {
                policyID: 'pol123',
                bank: 'oauth.americanexpressfdx.com 1001',
                feedName: 'American Express Business',
                consentGrantedAt: 1790000000,
                consentExpiresAt: 1797776000,
                warningDaysBeforeExpiry: 14,
            });

            // When the warning is displayed in the admins room
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then it explains the upcoming expiry and offers the workspace connection link
            expect(screen.getByText(/American Express Business card connection will need renewed consent in two weeks/)).toBeOnTheScreen();
            expect(screen.getByText(/Reconnect the card connection before consent expires/)).toBeOnTheScreen();
        });

        it('PLAID_BALANCE_FAILURE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE, {
                maskedAccountNumber: '***1234',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/1234/)).toBeOnTheScreen();
        });

        describe('COMMUTER_EXCLUSION action', () => {
            const COMMUTER_EXCLUSION_POLICY_ID = 'commuterPolicy';

            function renderCommuterExclusionAction() {
                const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION, {
                    distance: '1.00',
                    unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                });
                return render(
                    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
                        <ScreenWrapper testID="test">
                            <PortalProvider>
                                <ReportActionItem
                                    reportsParentHierarchy={undefined}
                                    chatReport={undefined}
                                    report={{reportID: 'testReport', policyID: COMMUTER_EXCLUSION_POLICY_ID}}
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
            }

            it('renders the workspace distance settings as a link for an admin', async () => {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${COMMUTER_EXCLUSION_POLICY_ID}`, {
                        id: COMMUTER_EXCLUSION_POLICY_ID,
                        role: CONST.POLICY.ROLE.ADMIN,
                    });
                });
                renderCommuterExclusionAction();
                await waitForBatchedUpdatesWithAct();

                expect(screen.getByText(/Removed 1.00 commuter/)).toBeOnTheScreen();
                // The anchor renders a nested pressable, so more than one node carries the link role
                expect(screen.getAllByRole(CONST.ROLE.LINK, {name: 'workspace distance settings'}).length).toBeGreaterThan(0);
            });

            it('renders the workspace distance settings as plain text for a member', async () => {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${COMMUTER_EXCLUSION_POLICY_ID}`, {
                        id: COMMUTER_EXCLUSION_POLICY_ID,
                        role: CONST.POLICY.ROLE.USER,
                    });
                });
                renderCommuterExclusionAction();
                await waitForBatchedUpdatesWithAct();

                expect(screen.getByText(/Removed 1.00 commuter/)).toBeOnTheScreen();
                expect(screen.queryByRole(CONST.ROLE.LINK, {name: 'workspace distance settings'})).not.toBeOnTheScreen();
            });
        });

        it('TAKE_CONTROL action renders changed approver message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL, {
                mentionedAccountIDs: [ACTOR_ACCOUNT_ID],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/changed the approver/i)).toBeOnTheScreen();
        });

        it('REROUTE action renders changed approver message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REROUTE, {
                mentionedAccountIDs: [ACTOR_ACCOUNT_ID],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/changed the approver/i)).toBeOnTheScreen();
        });

        it('SETTLEMENT_ACCOUNT_LOCKED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED, {
                maskedBankAccountNumber: '***5678',
                policyID: 'pol123',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/5678/)).toBeOnTheScreen();
        });

        it('AUTO_PAY_FEE_DISCLOSURE action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE, {
                policyID: 'pol123',
                accountID: ACTOR_ACCOUNT_ID,
                bankName: 'Chase',
                lastFour: '5678',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/enabled by test@test.com on the Chase account ending in 5678/)).toBeOnTheScreen();
            expect(screen.getAllByRole(CONST.ROLE.LINK, {name: 'auto-pay settings'}).length).toBeGreaterThan(0);
        });

        it('SUPPORT_TICKET_TAKEOVER action', async () => {
            // Given a Support Manager took over a ticket from a rep who has set a name
            const previousRepAccountID = 222;
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [previousRepAccountID]: {accountID: previousRepAccountID, displayName: 'Bob Lee', login: 'bob@expensify.com'},
                });
            });
            // Auth sends the takeover with no message fragments, only its originalMessage
            const action = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER, {
                    html: 'took over this ticket',
                    previousAssigneeAccountID: previousRepAccountID,
                    assigneeAccountID: ACTOR_ACCOUNT_ID,
                }),
                message: [],
            };

            // When the takeover action renders in the ticket
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then it comes from the Support Manager and names the rep from the action's account ID rather than showing the server's text
            expect(screen.getAllByText(actorEmail).length).toBeGreaterThan(0);
            expect(screen.getByText('took over this ticket from Bob Lee')).toBeOnTheScreen();
            // And a screen reader announces the same takeover text, since the action has no message fragments to read from
            expect(screen.getByLabelText(/, took over this ticket from Bob Lee$/)).toBeOnTheScreen();
        });

        it('SUPPORT_TICKET_TAKEOVER action when the previous rep has no name', async () => {
            // Given the previous rep's only identifier is their login
            const previousRepAccountID = 333;
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [previousRepAccountID]: {accountID: previousRepAccountID, displayName: 'carol@expensify.com', login: 'carol@expensify.com'},
                });
            });
            // Auth sends the takeover with no message fragments, only its originalMessage
            const action = {
                ...createReportAction(CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER, {
                    html: 'took over this ticket',
                    previousAssigneeAccountID: previousRepAccountID,
                    assigneeAccountID: ACTOR_ACCOUNT_ID,
                }),
                message: [],
            };

            // When the takeover action renders in the ticket
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // Then the rep is left out instead of showing their login to the customer
            expect(screen.getByText('took over this ticket')).toBeOnTheScreen();
            expect(screen.queryByText(/carol@expensify\.com/)).not.toBeOnTheScreen();
            // And the screen reader label uses the same fallback, without the rep's login
            expect(screen.getByLabelText(/, took over this ticket$/)).toBeOnTheScreen();
            expect(screen.queryByLabelText(/carol@expensify\.com/)).not.toBeOnTheScreen();
        });

        it('RENAMED action', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.RENAMED, {
                oldName: 'Old Room',
                newName: 'New Room',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/New Room/)).toBeOnTheScreen();
        });
    });

    describe('Actions requiring custom component props', () => {
        it('REPORT_PREVIEW renders deleted message when closed expense report with no expenses', async () => {
            const iouReportID = 'closedExpenseReport';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, {linkedReportID: iouReportID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
                    reportID: iouReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                });
            });

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport'}}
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

            expect(screen.getByText(translateLocal('parentReportAction.deletedReport'))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_QUEUED with missing bank account shows add bank account button', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    ownerAccountID: ACTOR_ACCOUNT_ID,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED, {paymentType: ''});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', ownerAccountID: ACTOR_ACCOUNT_ID}}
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

            expect(screen.getByText(translateLocal('bankAccount.addBankAccount'))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_QUEUED with missing wallet shows enable wallet button', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    ownerAccountID: ACTOR_ACCOUNT_ID,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED, {
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', ownerAccountID: ACTOR_ACCOUNT_ID}}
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

            expect(screen.getByText(translateLocal('iou.enableWallet'))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_QUEUED on a chat thread uses parentReport to resolve submitter and missing payment method', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}parentReport`, {
                    reportID: 'parentReport',
                    ownerAccountID: ACTOR_ACCOUNT_ID,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}threadReport`, {
                    reportID: 'threadReport',
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: 'parentReport',
                    parentReportActionID: 'parentAction',
                    ownerAccountID: 0,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED, {paymentType: ''});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{
                                    reportID: 'threadReport',
                                    type: CONST.REPORT.TYPE.CHAT,
                                    parentReportID: 'parentReport',
                                    parentReportActionID: 'parentAction',
                                    ownerAccountID: 0,
                                }}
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

            expect(screen.getByText(translateLocal('bankAccount.addBankAccount'))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_QUEUED with a credit bank account hides buttons and shows the waiting message', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    ownerAccountID: ACTOR_ACCOUNT_ID,
                });
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, createMock<BankAccountList>({acc1: {accountData: {defaultCredit: true}}}));
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED, {paymentType: ''});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', ownerAccountID: ACTOR_ACCOUNT_ID}}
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

            expect(screen.queryByText(translateLocal('bankAccount.addBankAccount'))).toBeNull();
            expect(screen.queryByText(translateLocal('iou.enableWallet'))).toBeNull();
            expect(screen.getByText(translateLocal('iou.waitingOnBankAccount', actorEmail))).toBeOnTheScreen();
        });

        it('REIMBURSEMENT_QUEUED with a Gold wallet tier hides the enable wallet button', async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    ownerAccountID: ACTOR_ACCOUNT_ID,
                });
                await Onyx.merge(ONYXKEYS.USER_WALLET, {tierName: CONST.WALLET.TIER_NAME.GOLD});
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED, {
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', ownerAccountID: ACTOR_ACCOUNT_ID}}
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

            expect(screen.queryByText(translateLocal('iou.enableWallet'))).toBeNull();
            expect(screen.getByText(translateLocal('iou.waitingOnEnabledWallet', actorEmail))).toBeOnTheScreen();
        });

        it('IOU PAY VBBA manual renders business bank account message with last 4 digits', async () => {
            await act(async () => {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, createMock<BankAccountList>({12345: {accountData: {accountNumber: '000098765'}}}));
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: false,
                bankAccountID: 12345,
            });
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/paid with bank account/i)).toBeOnTheScreen();
        });

        it('IOU PAY VBBA renders a past expected reimbursement date', async () => {
            // Given an ACH payment action with an expected reimbursement date in the past
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: false,
                accountNumber: 'XXXX1111',
                expectedDate: '2024-01-15',
            });

            // When the payment action is rendered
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the expected date is visible and included in the accessibility label
            expect(screen.getByText(/Waiting for payment to complete by Jan 15, 2024/i)).toBeOnTheScreen();
            expect(screen.getByLabelText(/Waiting for payment to complete by Jan 15, 2024/i)).toBeOnTheScreen();
        });

        it('IOU PAY VBBA omits the payment status when the expected date is invalid', async () => {
            // Given an ACH payment action with the backend's unknown-date sentinel
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: false,
                accountNumber: 'XXXX1111',
                expectedDate: '???',
            });

            // When the payment action is rendered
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the payment message remains visible without an incomplete status sentence
            expect(screen.getByText(/paid with bank account/i)).toBeOnTheScreen();
            expect(screen.queryByText(/Waiting for payment to complete/i)).toBeNull();
        });

        it('IOU PAY VBBA reads the expected date from an existing reimbursed action', async () => {
            // Given an ACH payment whose expected date only exists on the preceding reimbursed action
            const reportID = 'testReport';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: false,
                accountNumber: 'XXXX1111',
            });
            const reimbursedAction = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSED, {
                expectedDate: '2024-01-15',
            });
            reimbursedAction.reportActionID = 'reimbursed';
            reimbursedAction.created = '2025-07-12 09:03:16.653';
            const earlierReimbursedAction = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSED, {
                expectedDate: '2024-01-14',
            });
            earlierReimbursedAction.reportActionID = 'earlierReimbursed';
            earlierReimbursedAction.created = '2025-07-12 09:03:15.653';
            const laterReimbursedAction = createReportAction(CONST.REPORT.ACTIONS.TYPE.REIMBURSED, {
                expectedDate: '2024-01-16',
            });
            laterReimbursedAction.reportActionID = 'laterReimbursed';
            laterReimbursedAction.created = '2025-07-12 09:03:18.653';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                    [reimbursedAction.reportActionID]: reimbursedAction,
                    [earlierReimbursedAction.reportActionID]: earlierReimbursedAction,
                    [laterReimbursedAction.reportActionID]: laterReimbursedAction,
                    [action.reportActionID]: action,
                });
            });

            // When the payment action is rendered
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={createMock<Report>({reportID})}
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

            // Then the payment uses the preceding reimbursement date instead of an earlier or later action
            expect(screen.getByText(/Waiting for payment to complete by Jan 15, 2024/i)).toBeOnTheScreen();
        });

        it('IOU PAY with no original message renders nothing', async () => {
            // Given a payment action without an original message
            const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
                reportActionID: '12345',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2025-07-12 09:03:17.653',
                message: [],
            });

            // When the payment content is rendered
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <PaymentContent
                        action={action}
                        reportID={undefined}
                        expectedDate={undefined}
                        policyID={undefined}
                    />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then no payment message is shown
            expect(screen.queryByText(/paid/i)).toBeNull();
        });

        it('IOU PAY VBBA manual prefers originalMessage accountNumber over current policy account', async () => {
            const policyID = 'snapshot-policy';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    id: policyID,
                    achAccount: {
                        accountNumber: 'XXXX2222',
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: false,
                accountNumber: 'XXXX1111',
            });
            const report = {
                reportID: 'testReport',
                ownerAccountID: ACTOR_ACCOUNT_ID,
                policyID,
            } as Report;

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/1111/)).toBeOnTheScreen();
            expect(screen.queryByText(/2222/)).toBeNull();
        });

        it('IOU PAY VBBA automatic renders auto-paid message', async () => {
            await act(async () => {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, createMock<BankAccountList>({12345: {accountData: {accountNumber: '000098765'}}}));
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                automaticAction: true,
                bankAccountID: 12345,
            });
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/8765/)).toBeOnTheScreen();
        });

        it('IOU PAY with bankAccountID and payAsBusiness renders settleInvoiceBusiness message', async () => {
            await act(async () => {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, createMock<BankAccountList>({55555: {accountData: {accountNumber: '000012345'}}}));
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                automaticAction: false,
                bankAccountID: 55555,
                payAsBusiness: true,
                amount: 5000,
                currency: 'USD',
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider, CurrencyListContextProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/with business account/i)).toBeOnTheScreen();
            expect(screen.getByText(/2345/)).toBeOnTheScreen();
        });

        it('IOU PAY with bankAccountID and no payAsBusiness renders settleInvoicePersonal message', async () => {
            await act(async () => {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, createMock<BankAccountList>({77777: {accountData: {accountNumber: '000067890'}}}));
            });
            await waitForBatchedUpdatesWithAct();

            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                automaticAction: false,
                bankAccountID: 77777,
                payAsBusiness: false,
                amount: 3000,
                currency: 'USD',
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider, CurrencyListContextProvider]}>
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/with personal account/i)).toBeOnTheScreen();
            expect(screen.getByText(/7890/)).toBeOnTheScreen();
        });
    });

    describe('Default rendering fallbacks', () => {
        it('Default ADD_COMMENT renders message text', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'Hello world', text: 'Hello world'}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Hello world')).toBeOnTheScreen();
        });

        it('EXPORTED_TO_INTEGRATION renders exported message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/exported to/i)).toBeOnTheScreen();
        });

        it('EXPORTED_TO_INTEGRATION with reasoning shows Explain link', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, {
                label: 'NetSuite',
                automaticAction: true,
                reasoning: 'Test reasoning',
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Explain')).toBeOnTheScreen();
        });

        it('EXPORTED_TO_INTEGRATION without reasoning does not show Explain link', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, {
                label: 'NetSuite',
                automaticAction: true,
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('Explain')).not.toBeOnTheScreen();
        });

        it('EXPORTED_TO_INTEGRATION with reasoning does not produce double period before Explain', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, {
                label: 'NetSuite',
                automaticAction: true,
                reasoning: 'Test reasoning',
                reimbursableUrls: ['https://system.netsuite.com/'],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            // The rendered text must not contain ".." before "Explain"
            const text = screen.getByText('Explain');
            expect(text).toBeOnTheScreen();
            expect(document.body.textContent).not.toMatch(/\.\.\s*Explain/);
        });
    });

    describe('Card freeze/unfreeze actions', () => {
        it('CARD_FROZEN renders frozen card message', async () => {
            const cardFrozenMessage = 'User froze their Expensify Card (ending in 1384). New transactions will be declined until the card is unfrozen.';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN, {
                html: cardFrozenMessage,
                isNewDot: true,
                lastModified: '2025-07-12 09:03:17.653',
            });
            action.message = [{type: 'COMMENT', html: cardFrozenMessage, text: cardFrozenMessage}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/froze their Expensify Card/)).toBeOnTheScreen();
        });

        it('CARD_UNFROZEN renders unfrozen card message', async () => {
            const cardUnfrozenMessage = 'User unfroze their Expensify Card (ending in 1384). This card can now be used for transactions.';
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN, {
                html: cardUnfrozenMessage,
                isNewDot: true,
                lastModified: '2025-07-12 09:03:17.653',
            });
            action.message = [{type: 'COMMENT', html: cardUnfrozenMessage, text: cardUnfrozenMessage}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/unfroze their Expensify Card/)).toBeOnTheScreen();
        });
    });

    describe('Early returns', () => {
        it('CREATED non-harvest renders ReportActionItemCreated', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    type: CONST.REPORT.TYPE.CHAT,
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
                                report={{reportID: 'testReport', type: CONST.REPORT.TYPE.CHAT}}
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

            expect(screen.getByLabelText(translateLocal('accessibilityHints.chatWelcomeMessage'))).toBeOnTheScreen();
        });

        it('CREATED names the chat whose details its avatar opens', async () => {
            // Given a new chat with Concierge, whose welcome avatar opens the chat's details. The chat is named after its
            // participant, so Concierge is a participant with its personal details.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, displayName: 'Concierge', login: CONST.EMAIL.CONCIERGE},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
                    reportID: 'testReport',
                    type: CONST.REPORT.TYPE.CHAT,
                    reportName: 'Concierge',
                    participants: {[CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the created action renders
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {});
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', type: CONST.REPORT.TYPE.CHAT}}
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

            // Then a screen reader hears whose details the avatar opens instead of a bare "Details"
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('accessibilityHints.chatDetails', 'Concierge')})).toBeOnTheScreen();
        });

        it('isChronosOOOListAction renders ChronosOOOListActions', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.CHRONOS_OOO_LIST, {});
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/You haven't created any events/)).toBeOnTheScreen();
        });

        it('IOU PAY with isWaitingOnBankAccount returns null', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            });
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItem
                                reportsParentHierarchy={undefined}
                                chatReport={undefined}
                                report={{reportID: 'testReport', isWaitingOnBankAccount: true}}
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

            // Should return null - actor name should not appear
            expect(screen.queryByText(actorEmail)).not.toBeOnTheScreen();
        });
    });

    describe('Workspace change log - settings and rates', () => {
        const policyLogWithRealData = [
            {
                testTitle: 'UPDATE_AUTO_REPORTING_FREQUENCY',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY,
                originalMessage: {oldFrequency: 'weekly', newFrequency: 'monthly'},
                assertion: /monthly/i,
            },
            {
                testTitle: 'IMPORT_CUSTOM_UNIT_RATES',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES,
                originalMessage: {customUnitName: 'Distance'},
                assertion: /Distance/,
            },
            {
                testTitle: 'ADD_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', rateName: 'Highway'},
                assertion: /Highway/,
            },
            {
                testTitle: 'DELETE_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', rateName: 'Highway'},
                assertion: /Highway/,
            },
            {
                testTitle: 'UPDATE_FEATURE_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED,
                originalMessage: {enabled: true, featureName: 'workflows'},
                assertion: /workflows/i,
            },
            {
                testTitle: 'UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED,
                originalMessage: {enabled: true},
                assertion: /auto-pay approved reports/i,
            },
            {
                testTitle: 'UPDATE_REIMBURSEMENT_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED,
                originalMessage: {enabled: true},
                assertion: /enabled reimbursements/i,
            },
            {
                testTitle: 'UPDATE_ACH_ACCOUNT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT,
                originalMessage: {maskedBankAccountNumber: '****1234', bankAccountName: 'Checking'},
                assertion: /Checking/,
            },
            {
                testTitle: 'UPDATE_AUTO_HARVESTING',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                originalMessage: {value: true},
                assertion: /enabled submissions/i,
            },
            {testTitle: 'SET_AUTO_JOIN', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN, originalMessage: {enabled: true}, assertion: /enabled pre-approval/i},
            {testTitle: 'UPDATE_TIME_ENABLED', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED, originalMessage: {enabled: true}, assertion: /time tracking/i},
            {
                testTitle: 'UPDATE_DEFAULT_TITLE_ENFORCED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED,
                originalMessage: {value: true},
                assertion: /Enforce default report titles/i,
            },
            {
                testTitle: 'UPDATE_DEFAULT_BILLABLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE,
                originalMessage: {oldDefaultBillable: 'NON_BILLABLE', newDefaultBillable: 'BILLABLE'},
                assertion: /BILLABLE/,
            },
            {
                testTitle: 'UPDATE_DEFAULT_REIMBURSABLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE,
                originalMessage: {oldDefaultReimbursable: 'REIMBURSABLE', newDefaultReimbursable: 'NON_REIMBURSABLE'},
                assertion: /NON_REIMBURSABLE/,
            },
            {
                testTitle: 'UPDATE_INVOICE_COMPANY_NAME',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME,
                originalMessage: {newValue: 'Acme Corp', oldValue: 'Old Corp'},
                assertion: /Acme Corp/,
            },
            {
                testTitle: 'UPDATE_INVOICE_COMPANY_WEBSITE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE,
                originalMessage: {newValue: 'https://acme.com', oldValue: 'https://old.com'},
                assertion: /acme\.com/,
            },
            {
                testTitle: 'UPDATE_IS_ATTENDEE_TRACKING_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED,
                originalMessage: {enabled: true},
                assertion: /attendee tracking/i,
            },
            {testTitle: 'UPDATE_CATEGORIES', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES, originalMessage: {count: 5}, assertion: /updated 5 categories/i},
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AGE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
                originalMessage: {oldMaxExpenseAge: 30, newMaxExpenseAge: 60},
                assertion: /60/,
            },
            {
                testTitle: 'UPDATE_TAG_LIST_NAME',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME,
                originalMessage: {oldName: 'Projects', newName: 'Departments'},
                assertion: /Departments/,
            },
            {testTitle: 'UPDATE_TAG_LIST', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST, originalMessage: {tagListName: 'Projects'}, assertion: /Projects/},
            {
                testTitle: 'UPDATE_TAG_LIST_REQUIRED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED,
                originalMessage: {tagListsName: 'Projects', isRequired: true},
                assertion: /Projects/,
            },
            {
                testTitle: 'ADD_TAG (isTagModificationAction)',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG,
                originalMessage: {tagListName: 'Projects', tagName: 'Sprint1'},
                assertion: /Sprint1/,
            },
            {
                testTitle: 'ADD_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE,
                originalMessage: {name: 'Budget Rule', approverAccountID: 123, approverEmail: 'approver@test.com', field: 'amount', approverName: 'John'},
                assertion: /approver@test\.com/,
            },
            {
                testTitle: 'DELETE_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE,
                originalMessage: {name: 'Budget Rule', approverAccountID: 123, approverEmail: 'approver@test.com', field: 'amount', approverName: 'John'},
                assertion: /approver@test\.com/,
            },
            {
                testTitle: 'UPDATE_OWNERSHIP',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP,
                originalMessage: {oldOwnerEmail: 'old@test.com', oldOwnerName: 'Old Owner'},
                assertion: /Old Owner/,
            },
        ];

        it.each(policyLogWithRealData)('$testTitle action', async ({actionName, originalMessage, assertion}) => {
            const action = createReportAction(actionName, originalMessage);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(assertion)).toBeOnTheScreen();
        });

        const complexPolicyLogWithRealData = [
            {
                testTitle: 'UPDATE_CUSTOM_UNIT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                originalMessage: {customUnitName: 'Distance', updatedField: 'taxEnabled', newValue: true},
                assertion: /tax tracking on distance rates/i,
            },
            {
                testTitle: 'UPDATE_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', customUnitRateName: 'Hwy', updatedField: 'rate', oldValue: '0.50', newValue: '0.55'},
                assertion: /Hwy/,
            },
            {
                testTitle: 'ADD_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD,
                originalMessage: {fieldName: 'Project', fieldType: 'dropdown'},
                assertion: /Project/,
            },
            {
                testTitle: 'UPDATE_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD,
                originalMessage: {updateType: 'updatedDefaultValue', fieldName: 'Project', defaultValue: 'General'},
                assertion: /General/,
            },
            {
                testTitle: 'DELETE_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD,
                originalMessage: {fieldType: 'dropdown', fieldName: 'Project'},
                assertion: /Project/,
            },
            {
                testTitle: 'UPDATE_EMPLOYEE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                originalMessage: {email: 'emp@test.com', fields: [{field: 'role', oldValue: 'user', newValue: 'admin'}]},
                assertion: /emp@test\.com/,
            },
            {
                testTitle: 'UPDATE_DEFAULT_APPROVER',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER,
                originalMessage: {approver: {email: 'john@test.com', name: 'John', accountID: 123}},
                assertion: /john@test\.com/,
            },
            {
                testTitle: 'UPDATE_SUBMITS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO,
                originalMessage: {
                    members: [{email: 'member@test.com', name: 'Member', accountID: 789}],
                    isDefaultApprover: true,
                    approver: {email: 'approver@test.com', name: 'Approver', accountID: 123},
                },
                assertion: /member@test\.com/,
            },
            {
                testTitle: 'UPDATE_FORWARDS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO,
                originalMessage: {approvers: [{email: 'approver@test.com', name: 'Approver', accountID: 123}], forwardsTo: {email: 'fwd@test.com', name: 'Fwd', accountID: 456}},
                assertion: /fwd@test\.com/,
            },
            {
                testTitle: 'UPDATE_OVER_LIMIT_FORWARDS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                originalMessage: {
                    member: {email: 'member@test.com', name: 'Member', accountID: 789},
                    overLimitForwardsTo: {email: 'overlimit@test.com', name: 'Over Limit Approver', accountID: 456},
                    limit: 10000,
                    currency: 'USD',
                },
                assertion: /overlimit@test\.com/,
            },
            {
                testTitle: 'UPDATE_APPROVAL_LIMIT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                originalMessage: {member: {email: 'member@test.com', name: 'Member', accountID: 789}, limit: 20000, previousLimit: 10000, currency: 'USD'},
                assertion: /member@test\.com/,
            },
            {
                testTitle: 'UPDATE_AUTO_REIMBURSEMENT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
                originalMessage: {oldLimit: 0, newLimit: 50000, currency: 'USD'},
                assertion: /auto-pay/i,
            },
            {
                testTitle: 'UPDATE_ADDRESS',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS,
                originalMessage: {newAddress: {addressStreet: '123 Main', city: 'Boston', state: 'MA', zipCode: '02101', country: 'US'}},
                assertion: /Boston/,
            },
            {
                testTitle: 'UPDATE_MANUAL_APPROVAL_THRESHOLD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD,
                originalMessage: {oldLimit: 10000, newLimit: 50000, currency: 'USD'},
                assertion: /manual approval/i,
            },
            {
                testTitle: 'UPDATE_DEFAULT_TITLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE,
                originalMessage: {newDefaultTitle: 'Report #{reportNumber}', oldDefaultTitle: 'Report'},
                assertion: /reportNumber/,
            },
            {
                testTitle: 'UPDATE_TIME_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE,
                originalMessage: {newRate: 3500, oldRate: 3000, currency: 'USD'},
                assertion: /hourly rate/i,
            },
            {
                testTitle: 'UPDATE_PROHIBITED_EXPENSES',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES,
                originalMessage: {newProhibitedExpenses: {alcohol: true}, oldProhibitedExpenses: {alcohol: false}},
                assertion: /prohibited/i,
            },
            {
                testTitle: 'UPDATE_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE,
                originalMessage: {field: 'amount', oldApproverEmail: 'old@test.com', newApproverEmail: 'new@test.com', name: 'Rule1', oldApproverName: 'Old', newApproverName: 'New'},
                assertion: /Rule1/,
            },
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
                originalMessage: {oldMaxExpenseAmountNoReceipt: 2500, newMaxExpenseAmountNoReceipt: 5000, currency: 'USD'},
                assertion: /receipt required/i,
            },
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AMOUNT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
                originalMessage: {oldMaxExpenseAmount: 100000, newMaxExpenseAmount: 500000, currency: 'USD'},
                assertion: /max expense amount/i,
            },
        ];

        it.each(complexPolicyLogWithRealData)('$testTitle action', async ({actionName, originalMessage, assertion}) => {
            const action = createReportAction(actionName, originalMessage);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(assertion)).toBeOnTheScreen();
        });

        it('REMOVED_FROM_APPROVAL_CHAIN renders approval workflow message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REMOVED_FROM_APPROVAL_CHAIN, {
                submittersAccountIDs: [ACTOR_ACCOUNT_ID],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/approval workflow/i)).toBeOnTheScreen();
        });
    });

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

    describe('Concierge feedback prompt', () => {
        const prompt = () => translateLocal('concierge.feedback.prompt');

        function createConciergeComment(moderationDecision?: DecisionName) {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.actorAccountID = CONST.ACCOUNT_ID.CONCIERGE;
            action.message = [{type: 'COMMENT', html: 'Here you go', text: 'Here you go', ...(moderationDecision ? {moderationDecision: {decision: moderationDecision}} : {})}];
            return action;
        }

        it('renders under the latest Concierge comment', async () => {
            renderItemWithAction(createConciergeComment(), true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });

        const THUMBS_UP_EMOJI_NAME = '+1';

        function buildThumbsUpReaction(timestamp: string) {
            return {
                [THUMBS_UP_EMOJI_NAME]: {
                    createdAt: timestamp,
                    oldestTimestamp: timestamp,
                    users: {[ACTOR_ACCOUNT_ID]: {id: String(ACTOR_ACCOUNT_ID), oldestTimestamp: timestamp, skinTones: {[CONST.EMOJI_DEFAULT_SKIN_TONE]: timestamp}}},
                },
            };
        }

        async function reactWithThumbsUp(action: ReportAction, timestamp: string) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${action.reportActionID}`, buildThumbsUpReaction(timestamp));
            });
        }

        async function clearReactions(action: ReportAction) {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${action.reportActionID}`, {});
            });
        }

        it('shows the acknowledgement in a second copy of the chat that did not take the press', async () => {
            // The side panel and the central pane each mount their own copy, and the reaction is what they share
            const action = createConciergeComment();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
            });

            renderItemWithAction(action, true);
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(prompt())).toBeOnTheScreen();

            await reactWithThumbsUp(action, DateUtils.getDBTime());

            expect(screen.getByText(translateLocal('concierge.feedback.thanks'))).toBeOnTheScreen();
            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('does not show the acknowledgement again when thumbs-up is added shortly after being removed', async () => {
            jest.useFakeTimers();

            try {
                // Given an unrated Concierge reply, the customer can leave feedback.
                const action = createConciergeComment();
                renderItemWithAction(action, true);
                await waitForBatchedUpdatesWithAct();

                // When the customer rates it, acknowledge their feedback for four seconds.
                await reactWithThumbsUp(action, '2025-07-12 09:03:18.000');
                expect(screen.getByText(translateLocal('concierge.feedback.thanks'))).toBeOnTheScreen();

                await act(async () => {
                    jest.advanceTimersByTime(4000);
                });
                expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();

                await clearReactions(action);
                expect(screen.getByText(prompt())).toBeOnTheScreen();

                // Then restoring the rating immediately does not repeat the acknowledgement.
                await reactWithThumbsUp(action, '2025-07-12 09:03:19.000');
                expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();
            } finally {
                jest.useRealTimers();
            }
        });

        it('does not acknowledge a rating that was already there when the chat was opened', async () => {
            const action = createConciergeComment();
            await reactWithThumbsUp(action, DateUtils.getDBTime());

            renderItemWithAction(action, true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();
            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        const PARENT_REPORT_ID = 'parentChatReport';
        const THREAD_REPORT_ID = 'threadReport';

        async function setUpThreadOffConciergeComment(conciergeAction: ReportAction, threadReportNameValuePairs?: Record<string, unknown>) {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, {reportID: PARENT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {[conciergeAction.reportActionID]: conciergeAction});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                    reportID: THREAD_REPORT_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: PARENT_REPORT_ID,
                    parentReportActionID: conciergeAction.reportActionID,
                });
                if (threadReportNameValuePairs) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${THREAD_REPORT_ID}`, threadReportNameValuePairs);
                }
            });
        }

        function renderThreadParentAction(conciergeActionID: string) {
            const threadReport = {
                reportID: THREAD_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: conciergeActionID,
            } as Report;
            return render(
                <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItemParentAction
                                reportID={THREAD_REPORT_ID}
                                report={threadReport}
                                action={createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {})}
                                transactionThreadReport={undefined}
                                parentReportAction={undefined}
                                shouldDisplayReplyDivider={false}
                                isFirstVisibleReportAction={false}
                                reportsParentHierarchy={undefined}
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
        }

        it('offers the prompt on the message a thread hangs off once the rating is taken back', async () => {
            // The backend keeps its feedback marker on the thread after the reaction is removed, so the marker must not decide this message
            const conciergeAction = createConciergeComment();
            await setUpThreadOffConciergeComment(conciergeAction, {conciergeFeedbackForReportActionID: conciergeAction.reportActionID});

            renderThreadParentAction(conciergeAction.reportActionID);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });

        it('keeps the prompt off the message a thread hangs off while the rating is still there', async () => {
            const conciergeAction = createConciergeComment();
            await setUpThreadOffConciergeComment(conciergeAction, {conciergeFeedbackForReportActionID: conciergeAction.reportActionID});
            await reactWithThumbsUp(conciergeAction, DateUtils.getDBTime());

            renderThreadParentAction(conciergeAction.reportActionID);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('does not render while moderation has the message hidden', async () => {
            renderItemWithAction(createConciergeComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN), true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('renders once the user reveals the hidden message', async () => {
            renderItemWithAction(createConciergeComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN), true);
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });
    });

    describe('ChatMessageContent moderation and actionable buttons', () => {
        function createModeratedComment(decision?: DecisionName, reportActionID = '12345') {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.reportActionID = reportActionID;
            action.message = [
                {
                    type: 'COMMENT',
                    html: 'flagged receipt',
                    text: 'flagged receipt',
                    ...(decision ? {moderationDecision: {decision}} : {}),
                },
            ];
            return action;
        }

        // The reaction response replaces the action object while leaving the moderation decision alone.
        function replaceActionLikeReactionResponse(action: ReportAction): ReportAction {
            return {
                ...action,
                created: '2026-11-23 12:00:00.000',
                message: Array.isArray(action.message) ? [...action.message] : action.message,
            };
        }

        function ModeratedReportActionItem({action}: {action: ReportAction}) {
            return (
                <ComposeProviders
                    components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
                >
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>
            );
        }

        it('flagged message shows "Reveal message" button when moderation decision is hidden', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'bad message', text: 'bad message', moderationDecision: {decision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN}}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Reveal message')).toBeOnTheScreen();
        });

        it('clicking "Reveal message" toggles to "Hide message"', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'bad message', text: 'bad message', moderationDecision: {decision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN}}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Hide message')).toBeOnTheScreen();
        });

        it('keeps a revealed flagged attachment visible when a reaction replaces the action object', async () => {
            // Given a bullying flag hides the attachment until the receiver chooses to reveal it
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();

            // When the receiver reveals it and the reaction response merges a new action object with the same decision
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();
            rerender(<ModeratedReportActionItem action={replaceActionLikeReactionResponse(action)} />);
            await waitForBatchedUpdatesWithAct();

            // Then the reveal sticks, because the moderation decision did not change
            expect(screen.getByText('flagged receipt')).toBeOnTheScreen();
            expect(screen.getByText('Hide message')).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('moderation.flaggedContent'))).not.toBeOnTheScreen();
        });

        it('requires a fresh reveal when the moderation decision changes, including a return to the revealed decision', async () => {
            // Given the receiver has revealed a pending-hide attachment
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            // When a moderator hides it, then the decision returns to pending hide
            const hiddenAction = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN);
            rerender(<ModeratedReportActionItem action={hiddenAction} />);
            await waitForBatchedUpdatesWithAct();

            // Then the new decision hides the attachment again
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();

            const pendingHideAgain = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            rerender(<ModeratedReportActionItem action={pendingHideAgain} />);
            await waitForBatchedUpdatesWithAct();

            // Then returning to the previously revealed decision still requires a fresh reveal
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.getByText('Reveal message')).toBeOnTheScreen();
        });

        it('hides a different flagged action rendered by the same row', async () => {
            // Given the receiver revealed one flagged attachment
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE, 'action-a');
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            // When the row is reused for another attachment with the same decision
            rerender(<ModeratedReportActionItem action={createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE, 'action-b')} />);
            await waitForBatchedUpdatesWithAct();

            // Then that attachment starts hidden, so a reveal does not leak across actions
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();
        });

        it.each([CONST.MODERATION.MODERATOR_DECISION_APPROVED, CONST.MODERATION.MODERATOR_DECISION_PENDING, CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE, undefined])(
            'keeps a comment visible when the moderation decision is %s',
            async (decision) => {
                // Given approved, pending, pending-remove, and an absent decision are not hide decisions
                const action = createModeratedComment(decision);

                // When the row mounts, because these decisions must stay visible from the first render
                render(<ModeratedReportActionItem action={action} />);
                await waitForBatchedUpdatesWithAct();

                // Then the comment stays visible and offers no reveal control
                expect(screen.getByText('flagged receipt')).toBeOnTheScreen();
                expect(screen.queryByText('Reveal message')).not.toBeOnTheScreen();
            },
        );

        it('actionable track expense whisper renders track expense buttons', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER, {
                transactionID: 'tx123',
            });
            action.message = [{type: 'COMMENT', html: 'Track this expense', text: 'Track this expense'}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('actionableMentionTrackExpense.submitToEmployer' as TranslationPaths))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('actionableMentionTrackExpense.nothing' as TranslationPaths))).toBeOnTheScreen();
        });
    });

    // Path: No FE flow creates IOU + reject/cancel/delete/approve actions; this defensive path is only
    // reachable from BE-emitted actions
    describe('IOUReportActionMessage edge subtypes', () => {
        const TEST_REPORT_ID = 'iouEdgeReport123';
        const TEST_TRANSACTION_ID = 'iouEdgeTx456';

        it.each([CONST.IOU.REPORT_ACTION_TYPE.REJECT, CONST.IOU.REPORT_ACTION_TYPE.CANCEL, CONST.IOU.REPORT_ACTION_TYPE.DELETE, CONST.IOU.REPORT_ACTION_TYPE.APPROVE])(
            'renders IOU display text for IOU + %s action when transaction exists in Onyx',
            async (subtype) => {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                        transactionID: TEST_TRANSACTION_ID,
                        amount: 4200,
                        currency: 'USD',
                        reportID: TEST_REPORT_ID,
                        merchant: 'Test Merchant',
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, {
                        reportID: TEST_REPORT_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    });
                });

                const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                    type: subtype,
                    IOUTransactionID: TEST_TRANSACTION_ID,
                    amount: 4200,
                    currency: 'USD',
                });
                action.reportID = TEST_REPORT_ID;
                renderItemWithAction(action);
                await waitForBatchedUpdatesWithAct();

                // getIOUReportActionDisplayMessage only special-cases `type === 'pay'`. For all other action
                // types, the displayed text is picked from the REPORT's state (isSettled, isReportApproved)
                // and the action's structural shape (split bill, track expense).
                expect(screen.getByText(translateLocal('iou.expenseAmount', '-$42.00', 'Test Merchant'))).toBeOnTheScreen();
            },
        );

        it('renders flagged content text instead of IOU display when isHidden is true', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.REJECT,
                IOUTransactionID: TEST_TRANSACTION_ID,
                amount: 4200,
                currency: 'USD',
            });
            action.reportID = TEST_REPORT_ID;

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItemMessage
                                action={action}
                                displayAsGroup={false}
                                reportID={TEST_REPORT_ID}
                                isHidden
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
        });
    });
});
