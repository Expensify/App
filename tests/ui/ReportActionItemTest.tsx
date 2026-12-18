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

            fireEvent.press(workspaceRulesLink);

            expect(openLink).toHaveBeenCalledTimes(1);
            // Without areRulesEnabled on policy, the link points to the help URL
            expect(openLink).toHaveBeenCalledWith(CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL, expect.any(String), false, undefined);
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
});
