import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ExportIntegration from '@components/ReportActionItem/ExportIntegration';
import IssueCardMessage from '@components/ReportActionItem/IssueCardMessage';
import {ShowContextMenuActionsContext} from '@components/ShowContextMenuContext';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import useTheme from '@hooks/useTheme';

import * as ReportActions from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';

import PolicyChangeLogContent from '@pages/inbox/report/actionContents/PolicyChangeLogContent';
import WisePaymentDetailsMessage from '@pages/inbox/report/actionContents/WisePaymentDetailsMessage';
import {showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';
import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';
import type {OriginalMessageExportIntegration} from '@src/types/onyx/OriginalMessage';

import type * as ReactNavigation from '@react-navigation/native';
import type {ReactElement} from 'react';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import {Linking} from 'react-native';
import Onyx from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import createMock from '../utils/createMock';
import {getViewPrototype} from '../utils/ReactNativeMockUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: () => {},
    useNavigation: () => ({}),
    useRoute: () => ({key: 'report', name: 'Report', params: {}}),
}));
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({
    showContextMenu: jest.fn(),
    hideContextMenu: jest.fn(),
    isActiveReportAction: () => false,
    clearActiveReportAction: jest.fn(),
    hideDeleteModal: jest.fn(),
}));
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => (path: string) => path);

const EXPORT_URL = 'https://example.app.netsuite.com/app/common/search/searchresults.nl?searchtype=Transaction&copy_id=1&Transaction_TYPE=ExpRept';
const EXPORT_REASONING = 'Exported automatically after the final approval.';
const HELP_URL = 'https://help.expensify.com/articles/workspace-rules';

type ExportAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>;
type CardAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL>;

function createExportAction(originalMessage?: Partial<OriginalMessageExportIntegration & {reasoning: string}>) {
    return createMock<ExportAction>({
        reportActionID: '1',
        reportID: '10',
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        created: '2026-12-18 00:00:00.000',
        originalMessage: {label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, reimbursableUrls: [EXPORT_URL], nonReimbursableUrls: [], ...originalMessage},
    });
}

async function renderMessage(message: ReactElement) {
    render(<ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider]}>{message}</ComposeProviders>);
    await waitForBatchedUpdatesWithAct();
}

async function renderReportAction(action: ReportAction, report: Report, isThreadReportParentAction: boolean) {
    // A message measures itself before it opens its menu, and the default mock never reports a measurement
    jest.spyOn(getViewPrototype(), 'measureInWindow').mockImplementation((onMeasured) => onMeasured(0, 0, 100, 20));
    await renderMessage(
        <CurrencyListContextProvider>
            <PlaybackContextProvider>
                <PortalProvider>
                    <ReportActionItem
                        report={report}
                        action={action}
                        isThreadReportParentAction={isThreadReportParentAction}
                        reportsParentHierarchy={undefined}
                        chatReport={undefined}
                        transactionThreadReport={undefined}
                        parentReportAction={undefined}
                        displayAsGroup={false}
                        shouldDisplayNewMarker={false}
                        isFirstVisibleReportAction={false}
                    />
                </PortalProvider>
            </PlaybackContextProvider>
        </CurrencyListContextProvider>,
    );
}

describe('Links in system messages', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        ['without an Explain link', undefined, 'out-of-pocket expenses.'],
        ['with an Explain link', EXPORT_REASONING, 'out-of-pocket expenses'],
    ])('opens the link menu for the expense link of an export message %s', async (_description, reasoning, linkText) => {
        // Given an export message, which gains an Explain link only when the action has reasoning
        await renderMessage(
            <ExportIntegration
                action={createExportAction({reasoning})}
                originalReport={undefined}
            />,
        );

        // When the user opens the context menu on the expense link
        fireEvent(screen.getByText(linkText), 'longPress', {preventDefault: jest.fn()});

        // Then the menu is the link's own, holding the untouched export URL, because the message's menu would copy the message link instead
        expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({type: CONST.CONTEXT_MENU_TYPES.LINK, selection: EXPORT_URL}));
    });

    it('shows an export label that contains HTML characters as it is', async () => {
        // Given a report exported with a template whose name, typed by a person, looks like a tag
        await renderMessage(
            <ExportIntegration
                action={createExportAction({label: 'R&D <Q1 draft>'})}
                originalReport={undefined}
            />,
        );

        // When the message is on screen
        // Then the whole name and the link after it are there, because a name read as HTML would cut the message off
        expect(screen.getByText(/exported to R&D <Q1 draft> and successfully created a record for/)).toBeOnTheScreen();
        expect(screen.getByText('out-of-pocket expenses.')).toBeOnTheScreen();
    });

    it.each([undefined, EXPORT_REASONING])('keeps a usable Copy URL destination for mapped company card exports with reasoning %s', async (reasoning) => {
        // Given an export whose ordinary company-card link opens its expense breakdown thread
        const openThread = jest.spyOn(ReportActions, 'navigateToAndOpenChildReport').mockImplementation(() => {});
        const explain = jest.spyOn(ReportActions, 'explain');
        await renderMessage(
            <ExportIntegration
                action={createExportAction({
                    label: CONST.EXPORT_LABELS.QBO,
                    reimbursableUrls: [],
                    nonReimbursableUrls: ['https://qbo.intuit.com/app/expense?txnId=1', 'https://qbo.intuit.com/app/expense?txnId=2'],
                    nonReimbursableTransactionIDs: [['1'], ['2']],
                    reasoning,
                })}
                originalReport={{reportID: '10'}}
            />,
        );

        // When the user long presses instead of opening the thread
        fireEvent(screen.getByText('company card expenses'), 'longPress', {preventDefault: jest.fn()});

        // Then Copy URL retains the real external fallback rather than a synthetic, invalid thread path
        expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({type: CONST.CONTEXT_MENU_TYPES.LINK, selection: 'https://qbo.intuit.com/app/expenses'}));

        // When the same rendered anchor is pressed normally
        fireEvent.press(screen.getByText('company card expenses'));
        await waitForBatchedUpdatesWithAct();

        // Then its HTML attribute selects thread navigation without starting an explanation
        expect(openThread).toHaveBeenCalledTimes(1);
        expect(explain).not.toHaveBeenCalled();
    });

    it('keeps accounting record IDs as plain text', async () => {
        // Given an export to an integration that returns record IDs instead of URLs
        await renderMessage(
            <ExportIntegration
                action={createExportAction({label: CONST.EXPORT_LABELS.INTACCT, reimbursableUrls: ['SI-123'], nonReimbursableUrls: ['SI-456', 'SI-789']})}
                originalReport={undefined}
            />,
        );

        // When the message is on screen
        // Then it names both kinds of expenses without a link, because an ID is not an address the link could open
        expect(screen.getByText(/out-of-pocket expenses and company card expenses/)).toBeOnTheScreen();
        expect(screen.queryAllByRole(CONST.ROLE.LINK)).toHaveLength(0);
    });

    it.each([
        ['in a chat', {}, false],
        ['at the top of its own thread', {}, true],
        ['in a report the user can only read', {permissions: [CONST.REPORT.PERMISSIONS.READ]}, false],
    ])('opens the menu of the message for its Explain link %s', async (_description, reportFields, isThreadReportParentAction) => {
        // Given an export message with an Explain link, in a place that decides which options its menu offers
        await renderReportAction(createExportAction({reasoning: EXPORT_REASONING}), {reportID: '10', type: CONST.REPORT.TYPE.CHAT, ...reportFields}, isThreadReportParentAction);

        // When the user long presses the text of the message, and then its Explain link
        fireEvent(screen.getByText(/successfully created a record for/), 'longPress', {preventDefault: jest.fn()});
        fireEvent(screen.getByText('Explain'), 'longPress', {preventDefault: jest.fn()});

        // Then both open the same menu, because options hidden for the message, such as replying in the thread it already heads, must not come back on its link
        const [messageMenu, explainMenu] = jest.mocked(showContextMenu).mock.calls.map(([menu]) => menu);
        expect(messageMenu).toMatchObject({type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION, reportAction: {isThreadReportParentAction}});
        expect(explainMenu).toMatchObject({
            type: messageMenu?.type,
            report: messageMenu?.report,
            reportAction: messageMenu?.reportAction,
            disabledOptions: messageMenu?.disabledOptions,
        });
    });

    it('handles a long press on the Explain link itself', async () => {
        // Given an export message with an Explain link, without the message around it that would handle a long press the link ignores
        const showMessageContextMenu = jest.fn();
        await renderMessage(
            <ShowContextMenuActionsContext.Provider value={{checkIfContextMenuActive: () => {}, onShowContextMenu: () => {}, showMessageContextMenu}}>
                <ExportIntegration
                    action={createExportAction({reasoning: EXPORT_REASONING})}
                    originalReport={undefined}
                />
            </ShowContextMenuActionsContext.Provider>,
        );

        // When the user long presses Explain
        fireEvent(screen.getByText('Explain'), 'longPress', {preventDefault: jest.fn()});

        // Then the link asks for the menu, because on a phone a link that ignores a long press treats it as a press and asks for the explanation
        expect(showMessageContextMenu).toHaveBeenCalledTimes(1);
    });

    it('opens no menu for the Explain link of a message that has none', async () => {
        // Given an export message with an Explain link that failed, so the message offers no menu
        await renderReportAction({...createExportAction({reasoning: EXPORT_REASONING}), errors: {failed: 'The export failed'}}, {reportID: '10', type: CONST.REPORT.TYPE.CHAT}, false);

        // When the user long presses the text of the message, and then its Explain link
        fireEvent(screen.getByText(/successfully created a record for/), 'longPress', {preventDefault: jest.fn()});
        fireEvent(screen.getByText('Explain'), 'longPress', {preventDefault: jest.fn()});

        // Then neither opens a menu, because the link must not offer actions that the message itself does not
        expect(showContextMenu).not.toHaveBeenCalled();
    });

    it('draws the Explain link in the same color as the other links of the message', async () => {
        // Given the link color, and an export message with an expense link and an Explain link in muted text
        const linkStyle = {color: renderHook(() => useTheme()).result.current.link};
        const message = (
            <ExportIntegration
                action={createExportAction({reasoning: EXPORT_REASONING})}
                originalReport={undefined}
            />
        );

        // When the message is rendered
        await renderMessage(message);

        // Then both links have the link color, because in the muted color Explain would look like plain text
        expect(screen.getByText('out-of-pocket expenses')).toHaveStyle(linkStyle);
        expect(screen.getByText('Explain')).toHaveStyle(linkStyle);
    });

    it('opens the link menu for the card link of a replaced card message', async () => {
        // Given a replaced card message whose card the current user can open
        const card = {...createRandomExpensifyCard(100, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}), cardID: 100};
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: 1, email: 'cardholder@example.com'},
            [ONYXKEYS.CARD_LIST]: {[card.cardID]: card},
        });
        await renderMessage(
            <IssueCardMessage
                action={createMock<CardAction>({
                    reportActionID: '2',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL,
                    originalMessage: {assigneeAccountID: 1, cardID: card.cardID},
                })}
                policyID="policy1"
            />,
        );

        // When the user opens the context menu on the card link
        fireEvent(screen.getByText('replacement card'), 'longPress', {preventDefault: jest.fn()});

        // Then the menu offers the card's URL, because the link is as copyable as one in a comment
        const menu = jest.mocked(showContextMenu).mock.calls.at(0)?.at(0);
        expect(menu?.type).toBe(CONST.CONTEXT_MENU_TYPES.LINK);
        expect(menu?.selection).toContain(String(card.cardID));
    });

    it('opens the link menu for the help link of a forced upgrade message', async () => {
        // Given the message left when a workspace was upgraded to the Control plan
        await renderMessage(
            <PolicyChangeLogContent
                action={createMock<ReportAction>({reportActionID: '3', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE})}
                policyID="policy1"
            />,
        );

        // When the user opens the context menu on its help link
        fireEvent(screen.getByText('here'), 'longPress', {preventDefault: jest.fn()});

        // Then the menu offers the help URL
        expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({type: CONST.CONTEXT_MENU_TYPES.LINK, selection: CONST.COLLECT_UPGRADE_HELP_URL}));
    });

    it('opens the Wise payment details over the current screen, and leaves the other link of the message alone', async () => {
        // Given a Wise payment message with a help link next to the details link
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
        await renderMessage(
            <WisePaymentDetailsMessage
                message={`paid via <a href="${HELP_URL}">workspace rules</a>.`}
                reportID="10"
            />,
        );

        // When the user presses both links
        fireEvent.press(screen.getByText('View details'));
        fireEvent.press(screen.getByText('workspace rules'));

        // Then only the details link navigates, on top of whichever screen shows the message, and the help link opens its URL
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.PAYMENT_DETAILS.path);
        expect(openURL).toHaveBeenCalledTimes(1);
        expect(openURL).toHaveBeenCalledWith(HELP_URL);

        // When the user opens the context menu on the details link
        fireEvent(screen.getByText('View details'), 'longPress', {preventDefault: jest.fn()});

        // Then the menu offers the details URL, which opens the same page when shared
        const menu = jest.mocked(showContextMenu).mock.calls.at(0)?.at(0);
        expect(menu?.type).toBe(CONST.CONTEXT_MENU_TYPES.LINK);
        expect(menu?.selection).toMatch(new RegExp(`/r/10/${DYNAMIC_ROUTES.PAYMENT_DETAILS.path}$`));
    });
});
