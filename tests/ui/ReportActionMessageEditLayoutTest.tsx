import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import Composer from '@components/Composer';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {KeyboardStateProvider} from '@components/withKeyboardState';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import getPlatform from '@libs/getPlatform';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import type {ReportActionComposeProps} from '@pages/inbox/report/ReportActionCompose/ReportActionCompose';
import ReportActionCompose from '@pages/inbox/report/ReportActionCompose/ReportActionCompose';
import {ReportActionEditMessageContextProvider} from '@pages/inbox/report/ReportActionEditMessageContext';
import type {ReportActionItemMessageEditProps} from '@pages/inbox/report/ReportActionItemMessageEdit';
import ReportActionItemMessageEdit from '@pages/inbox/report/ReportActionItemMessageEdit';
import {draftMessageVideoAttributeCache} from '@pages/inbox/report/useDraftMessageVideoAttributeCache';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as NativeNavigation from '@react-navigation/native';
import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

/**
 * Exercises where message edit appears on narrow (main @ReportActionCompose) vs wide (@ReportActionItemMessageEdit),
 * draft set/unset, and layout switching. TestIDs: CONST.COMPOSER.TEST_ID.*
 */

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const narrowLayout = createMock<ReturnType<typeof useResponsiveLayout>>({
    shouldUseNarrowLayout: true,
    isSmallScreenWidth: true,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isExtraSmallScreenWidth: false,
    isMediumScreenWidth: false,
    onboardingIsMediumOrLargerScreenWidth: false,
    isLargeScreenWidth: false,
    isSmallScreen: true,
});

const wideLayout = createMock<ReturnType<typeof useResponsiveLayout>>({
    shouldUseNarrowLayout: false,
    isSmallScreenWidth: false,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isExtraSmallScreenWidth: false,
    isMediumScreenWidth: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isLargeScreenWidth: true,
    isSmallScreen: false,
});

// A report opened in the RHP on a wide screen: shouldUseNarrowLayout is true, but the screen is not small
const wideRHPLayout = createMock<ReturnType<typeof useResponsiveLayout>>({
    ...wideLayout,
    shouldUseNarrowLayout: true,
    isInNarrowPaneModal: true,
});

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'web'),
}));

jest.mock('@libs/ComponentUtils', () => ({
    forceClearInput: jest.fn(),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((num: number) => num.toString()),
        formatPhoneNumber: jest.fn((text: string) => text),
    })),
);

jest.mock('@hooks/usePaginatedReportActions', () => jest.fn(() => ({reportActions: [], hasNewerActions: false, hasOlderActions: false})));
jest.mock('@hooks/useParentReportAction', () => jest.fn(() => null));
jest.mock('@hooks/useReportTransactionsCollection', () => jest.fn(() => ({})));
jest.mock('@hooks/useShortMentionsList', () => jest.fn(() => ({availableLoginsList: []})));
jest.mock('@hooks/useSidePanelState', () => jest.fn(() => ({})));
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

jest.mock('@libs/actions/Report', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/Report');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        editReportComment: jest.fn(),
    };
});

jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@pages/inbox/report/ContextMenu/ReportActionContextMenu');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        showDeleteModal: jest.fn(),
    };
});

jest.mock('@components/DropZone/DualDropZone', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string; children?: React.ReactNode}>>>('react-native');
    return ({shouldAcceptSingleReceipt}: {shouldAcceptSingleReceipt?: boolean}) => (
        <RN.Text testID="dual-drop-zone">{shouldAcceptSingleReceipt ? 'receipt-editable' : 'receipt-not-editable'}</RN.Text>
    );
});

const mockRouteReportID = {current: '1'};

jest.mock('@react-navigation/native', () => ({
    ...((): typeof NativeNavigation => {
        return jest.requireActual('@react-navigation/native');
    })(),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useIsFocused: jest.fn(() => true),
    useRoute: jest.fn(() => ({key: '', name: '', params: {reportID: mockRouteReportID.current}})),
}));

TestHelper.setupGlobalFetchMock();

const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);

const defaultReport = LHNTestUtils.getFakeReport();
mockRouteReportID.current = defaultReport.reportID;

const defaultProps: ReportActionComposeProps = {
    reportID: defaultReport.reportID,
};

const commentAction: ReportActionItemMessageEditProps['action'] = {
    ...LHNTestUtils.getFakeReportAction(),
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
};

const testIds = CONST.COMPOSER.TEST_ID;

const rootChatReport = LHNTestUtils.getFakeReport();
const threadReport = LHNTestUtils.getFakeReport();
const nestedThreadReport = LHNTestUtils.getFakeReport();

const rootChatMessageAction: ReportActionItemMessageEditProps['action'] = {
    ...LHNTestUtils.getFakeReportAction(),
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    childReportID: threadReport.reportID,
};

const threadMessageAction: ReportActionItemMessageEditProps['action'] = {
    ...LHNTestUtils.getFakeReportAction(),
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    childReportID: nestedThreadReport.reportID,
};

function ReportActionEditMessageContextProviderForReport({children}: PropsWithChildren) {
    return <ReportActionEditMessageContextProvider reportID={defaultReport.reportID}>{children}</ReportActionEditMessageContextProvider>;
}

function ReportActionEditMessageContextProviderForNestedThread({children}: PropsWithChildren) {
    return <ReportActionEditMessageContextProvider reportID={nestedThreadReport.reportID}>{children}</ReportActionEditMessageContextProvider>;
}

function ReportActionEditMessageContextProviderForThread({children}: PropsWithChildren) {
    return <ReportActionEditMessageContextProvider reportID={threadReport.reportID}>{children}</ReportActionEditMessageContextProvider>;
}

function ReportScreenProviders({children}: PropsWithChildren) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, KeyboardStateProvider, ReportActionEditMessageContextProviderForReport]}>{children}</ComposeProviders>;
}

/**
 * Simulates the product split: on wide, inline @ReportActionItemMessageEdit is mounted (isEditingInline in ReportActionItem);
 * on narrow it is not and edit happens in the main composer.
 */
type LayoutMode = 'narrow' | 'wide';
function MessageEditLayoutHost({layout}: {layout: LayoutMode}) {
    const isWide = layout === 'wide';
    return (
        <ReportScreenProviders>
            <ReportActionCompose {...defaultProps} />
            {isWide && (
                <ReportActionItemMessageEdit
                    action={commentAction}
                    reportID={defaultReport.reportID}
                    originalReportID={defaultReport.reportID}
                />
            )}
        </ReportScreenProviders>
    );
}

async function seedReportAndActions() {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${defaultReport.reportID}`, defaultReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${defaultReport.reportID}`, {
            [commentAction.reportActionID]: commentAction,
        });
    });
}

async function setReportActionDraftWithMessage(message: string) {
    await act(async () => {
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS, {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${defaultReport.reportID}`]: {
                [commentAction.reportActionID]: {message},
            },
        });
    });
}

async function clearReportActionDraftsForReport() {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${defaultReport.reportID}`, {});
    });
}

function renderNarrowMessageCompose() {
    mockUseResponsiveLayout.mockReturnValue(narrowLayout);
    return render(
        <ReportScreenProviders>
            <ReportActionCompose {...defaultProps} />
        </ReportScreenProviders>,
    );
}

async function seedNestedThreadHierarchyWithAncestorEditDraft(draftMessage: string) {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${rootChatReport.reportID}`, rootChatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, {
            ...threadReport,
            parentReportID: rootChatReport.reportID,
            parentReportActionID: rootChatMessageAction.reportActionID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${nestedThreadReport.reportID}`, {
            ...nestedThreadReport,
            parentReportID: threadReport.reportID,
            parentReportActionID: threadMessageAction.reportActionID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rootChatReport.reportID}`, {
            [rootChatMessageAction.reportActionID]: rootChatMessageAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReport.reportID}`, {
            [threadMessageAction.reportActionID]: threadMessageAction,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${rootChatReport.reportID}`, {
            [rootChatMessageAction.reportActionID]: {message: draftMessage},
        });
    });
}

async function getReportActionDraftMessage(reportID: string, reportActionID: string) {
    let draftMessage: string | undefined;
    await TestHelper.getOnyxData({
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${reportID}`,
        callback: (drafts) => {
            draftMessage = drafts?.[reportActionID]?.message;
        },
    });
    return draftMessage;
}

function getComposerWithTrackedFocus() {
    const input = ReportActionComposeFocusManager.composerRef.current;
    if (!input) {
        throw new Error('Expected the report composer to be mounted');
    }
    let isFocused = false;
    input.isFocused = () => isFocused;
    input.focus = () => {
        isFocused = true;
    };
    input.blur = () => {
        isFocused = false;
    };
    return input;
}

function mockComposerPlatform(platform: ReturnType<typeof getPlatform>) {
    jest.mocked(getPlatform).mockImplementation((shouldMobileWebBeDistinctFromWeb = false) =>
        platform === CONST.PLATFORM.MOBILE_WEB && !shouldMobileWebBeDistinctFromWeb ? CONST.PLATFORM.WEB : platform,
    );
}

function renderNestedThreadNarrowMessageCompose() {
    mockUseResponsiveLayout.mockReturnValue(narrowLayout);
    mockRouteReportID.current = nestedThreadReport.reportID;
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, KeyboardStateProvider, ReportActionEditMessageContextProviderForNestedThread]}>
            <ReportActionCompose reportID={nestedThreadReport.reportID} />
        </ComposeProviders>,
    );
}

function renderThreadNarrowMessageCompose() {
    mockUseResponsiveLayout.mockReturnValue(narrowLayout);
    mockRouteReportID.current = threadReport.reportID;
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, KeyboardStateProvider, ReportActionEditMessageContextProviderForThread]}>
            <ReportActionCompose reportID={threadReport.reportID} />
        </ComposeProviders>,
    );
}

describe('ReportActionMessageEdit layout and draft (narrow vs wide)', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(() => {
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        mockUseResponsiveLayout.mockReturnValue(narrowLayout);
        mockRouteReportID.current = defaultReport.reportID;
        jest.useFakeTimers();
    });

    afterEach(async () => {
        jest.useRealTimers();
        await act(async () => {
            await Onyx.clear();
        });
        draftMessageVideoAttributeCache.clear();
    });

    it('with no report-action draft, main composer is in normal draft message mode (not message-edit action row)', async () => {
        await seedReportAndActions();
        await waitForBatchedUpdatesWithAct();

        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(screen.queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();
    });

    it('when a report-action draft is set on narrow, main composer enters message edit mode and edit-mode test IDs are used', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Narrow body');
        await waitForBatchedUpdatesWithAct();

        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(screen.queryByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeNull();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER)).toBeOnTheScreen();
        const mainCompose = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        expect(within(mainCompose).getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Narrow body');
    });

    it('when the draft is cleared, message edit mode ends and normal draft action row returns', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Then remove');
        await waitForBatchedUpdatesWithAct();

        const {unmount} = renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();

        await clearReportActionDraftsForReport();
        await waitForBatchedUpdatesWithAct();

        unmount();
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(screen.queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();
    });

    it('on wide, main composer stays in normal action row while the inline @ReportActionItemMessageEdit is used', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Wide inline');
        await waitForBatchedUpdatesWithAct();

        mockUseResponsiveLayout.mockReturnValue(wideLayout);
        render(<MessageEditLayoutHost layout="wide" />);
        await waitForBatchedUpdatesWithAct();

        const mainRoot = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        expect(within(mainRoot).getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(within(mainRoot).queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();

        expect(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeOnTheScreen();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_INLINE)).toBeOnTheScreen();
        expect(screen.queryByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER)).toBeNull();
    });

    it('in the RHP on a wide screen, edits stay inline and typing in the main composer does not change the edit draft', async () => {
        // Given a report opened in the RHP on a wide screen, where shouldUseNarrowLayout is true but the screen is not small
        await seedReportAndActions();
        await setReportActionDraftWithMessage('RHP inline');
        await waitForBatchedUpdatesWithAct();

        mockUseResponsiveLayout.mockReturnValue(wideRHPLayout);
        render(<MessageEditLayoutHost layout="wide" />);
        await waitForBatchedUpdatesWithAct();

        // Then the main composer stays in normal draft mode and does not take the edited message
        const mainRoot = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        expect(within(mainRoot).getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(within(mainRoot).queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();
        expect(within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).not.toBe('RHP inline');
        expect(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeOnTheScreen();

        // When the user types in the main composer
        fireEvent.changeText(within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID), 'New comment');
        await waitForBatchedUpdatesWithAct();

        // Then the inline edit draft is unchanged, because the main composer only edits messages on small screens
        expect(await getReportActionDraftMessage(defaultReport.reportID, commentAction.reportActionID)).toBe('RHP inline');
    });

    it('switches the editing surface from inline (wide) to main composer (narrow) when layout becomes narrow', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Shared draft');
        await waitForBatchedUpdatesWithAct();

        mockUseResponsiveLayout.mockReturnValue(wideLayout);
        const {unmount} = render(
            <MessageEditLayoutHost
                key="msg-edit-layout-1"
                layout="wide"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeOnTheScreen();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_INLINE)).toBeOnTheScreen();
        const mainWide = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        expect(within(mainWide).getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();

        unmount();
        mockUseResponsiveLayout.mockReturnValue(narrowLayout);
        render(
            <MessageEditLayoutHost
                key="msg-edit-layout-2"
                layout="narrow"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeNull();
        expect(screen.queryByTestId(testIds.MESSAGE_EDIT_CANCEL_INLINE)).toBeNull();
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER)).toBeOnTheScreen();
    });

    it('switches the editing surface from main composer (narrow) to inline (wide) when layout becomes wide', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Back to wide');
        await waitForBatchedUpdatesWithAct();

        mockUseResponsiveLayout.mockReturnValue(narrowLayout);
        const {unmount} = render(
            <MessageEditLayoutHost
                key="msg-edit-layout-3"
                layout="narrow"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER)).toBeOnTheScreen();
        expect(screen.queryByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeNull();

        unmount();
        mockUseResponsiveLayout.mockReturnValue(wideLayout);
        render(
            <MessageEditLayoutHost
                key="msg-edit-layout-4"
                layout="wide"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        const main = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        expect(within(main).getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(within(main).queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();
        expect(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).toBeOnTheScreen();
        expect(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_INLINE)).toBeOnTheScreen();
    });

    it('in narrow message-edit-in-composer mode, updateComment keeps the main composer value in sync (editingState + shouldUseNarrowLayout branch in ComposerWithSuggestions)', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Start');
        await waitForBatchedUpdatesWithAct();

        mockUseResponsiveLayout.mockReturnValue(narrowLayout);
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        const mainRoot = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        const composer = within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID);
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();

        fireEvent.changeText(composer, 'Start, edited');
        await waitFor(() => {
            expect(within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Start, edited');
        });
    });

    it('keeps a nested-thread ancestor edit draft on the report that owns the action when typing in the narrow main composer', async () => {
        await seedNestedThreadHierarchyWithAncestorEditDraft('Parent body');
        await waitForBatchedUpdatesWithAct();

        renderNestedThreadNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        const mainRoot = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        const composer = within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID);
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(composer.props.value).toBe('Parent body');

        fireEvent.changeText(composer, 'Parent body, edited');
        await act(async () => {
            jest.advanceTimersByTime(CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME + 1);
        });
        await waitForBatchedUpdatesWithAct();

        expect(await getReportActionDraftMessage(rootChatReport.reportID, rootChatMessageAction.reportActionID)).toBe('Parent body, edited');
        expect(await getReportActionDraftMessage(nestedThreadReport.reportID, rootChatMessageAction.reportActionID)).toBeUndefined();
    });

    it('keeps a direct-parent edit draft on the parent report when editing from inside its own thread', async () => {
        await seedNestedThreadHierarchyWithAncestorEditDraft('Parent body');
        await waitForBatchedUpdatesWithAct();

        renderThreadNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        const mainRoot = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        const composer = within(mainRoot).getByTestId(CONST.COMPOSER.NATIVE_ID);
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(composer.props.value).toBe('Parent body');

        fireEvent.changeText(composer, 'Parent body, edited');
        await act(async () => {
            jest.advanceTimersByTime(CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME + 1);
        });
        await waitForBatchedUpdatesWithAct();

        // The edited action's childReportID is the thread being viewed, so this is the shape that makes
        // getOriginalReportID's isThreadReportParentAction branch evaluable. The draft must still resolve
        // to the parent's own report, not to that report's parentReportID.
        expect(await getReportActionDraftMessage(rootChatReport.reportID, rootChatMessageAction.reportActionID)).toBe('Parent body, edited');
        expect(await getReportActionDraftMessage(threadReport.reportID, rootChatMessageAction.reportActionID)).toBeUndefined();
    });

    it.each(
        [CONST.PLATFORM.IOS, CONST.PLATFORM.ANDROID, CONST.PLATFORM.MOBILE_WEB].flatMap((platform) => [
            {platform, dismissKeyboard: true, keyboardState: 'dismissed'},
            {platform, dismissKeyboard: false, keyboardState: 'open'},
        ]),
    )('keeps the $platform keyboard $keyboardState when canceling a message edit', async ({platform, dismissKeyboard}) => {
        // Given a draft in the same mobile composer where the user edits a message.
        mockComposerPlatform(platform);
        await seedReportAndActions();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'Unsent reply');
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        const input = getComposerWithTrackedFocus();
        await setReportActionDraftWithMessage('Message to edit');
        await waitForBatchedUpdatesWithAct();
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));
        expect(input.isFocused()).toBe(true);

        // When the user cancels, either directly or after tapping the list to dismiss the keyboard.
        if (dismissKeyboard) {
            input.blur();
            fireEvent(screen.getByTestId(CONST.COMPOSER.NATIVE_ID), 'blur', {});
        }
        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await screen.findByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW);
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));

        // Then the normal draft returns with the focus the user chose.
        expect(ReportActionComposeFocusManager.composerRef.current).toBe(input);
        expect(screen.getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Unsent reply');
        expect(input.isFocused()).toBe(!dismissKeyboard);
    });

    it.each([CONST.PLATFORM.IOS, CONST.PLATFORM.ANDROID, CONST.PLATFORM.MOBILE_WEB])('drops the queued edit focus when canceling before it runs on %s', async (platform) => {
        // Given an edit whose focus request is still waiting for the context menu to finish closing.
        mockComposerPlatform(platform);
        await seedReportAndActions();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'Unsent reply');
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        const input = getComposerWithTrackedFocus();
        const modalID = ComposerFocusManager.getId();
        ComposerFocusManager.resetReadyToFocus(modalID);
        await setReportActionDraftWithMessage('Message to edit');
        await waitForBatchedUpdatesWithAct();

        // When the user cancels first and the focus request becomes ready afterwards.
        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await screen.findByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW);
        ComposerFocusManager.setReadyToFocus(modalID);
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));

        // Then the restored reply stays unfocused, because focusing it would open the keyboard for an edit that is over.
        expect(screen.getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Unsent reply');
        expect(input.isFocused()).toBe(false);
    });

    it.each([CONST.PLATFORM.IOS, CONST.PLATFORM.ANDROID])('restores the reply cursor on %s without focusing when canceling a message edit', async (platform) => {
        // Given an unsent reply with the cursor in the middle, because a cursor at the end would also pass without being restored.
        mockComposerPlatform(platform);
        await seedReportAndActions();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'Unsent reply');
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        const input = getComposerWithTrackedFocus();
        const setNativeSelection = jest.fn();
        input.setSelection = setNativeSelection;
        fireEvent(screen.getByTestId(CONST.COMPOSER.NATIVE_ID), 'selectionChange', {nativeEvent: {selection: {start: 3, end: 3}}});
        await setReportActionDraftWithMessage('Message to edit');
        await waitForBatchedUpdatesWithAct();
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));
        input.blur();
        fireEvent(screen.getByTestId(CONST.COMPOSER.NATIVE_ID), 'blur', {});
        setNativeSelection.mockClear();
        const focusInput = jest.spyOn(input, 'focus');

        // When the user cancels after dismissing the keyboard.
        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await screen.findByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW);
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));

        // Then the native input gets the saved cursor and no focus request, so typing continues where the user left off.
        expect(screen.getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Unsent reply');
        expect(setNativeSelection).toHaveBeenLastCalledWith(3, 3);
        expect(focusInput).not.toHaveBeenCalled();
    });

    it.each<LayoutMode>(['narrow', 'wide'])('restores desktop composer focus after canceling a message edit on %s layout', async (layout) => {
        // Given a desktop report with an unsent reply that should regain focus after editing.
        await seedReportAndActions();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'Unsent reply');
        mockUseResponsiveLayout.mockReturnValue(layout === 'narrow' ? narrowLayout : wideLayout);
        render(<MessageEditLayoutHost layout={layout} />);
        await waitForBatchedUpdatesWithAct();
        const input = getComposerWithTrackedFocus();
        await setReportActionDraftWithMessage('Message to edit');
        await waitForBatchedUpdatesWithAct();
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));

        // When the user cancels the edit after focus has left the main composer.
        input.blur();
        const mainComposer = screen.getByTestId(testIds.REPORT_ACTION_COMPOSE);
        fireEvent(within(mainComposer).getByTestId(CONST.COMPOSER.NATIVE_ID), 'blur', {});
        fireEvent.press(screen.getByTestId(layout === 'narrow' ? testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER : testIds.MESSAGE_EDIT_CANCEL_INLINE));
        await waitForBatchedUpdatesWithAct();
        await act(async () => jest.advanceTimersByTimeAsync(CONST.COMPOSER_FOCUS_DELAY));

        // Then the reply is ready for typing in the focused main composer on either desktop layout.
        expect(within(mainComposer).getByTestId(CONST.COMPOSER.NATIVE_ID).props.value).toBe('Unsent reply');
        expect(input.isFocused()).toBe(true);
    });

    it('cancel in narrow main composer returns to normal draft action row', async () => {
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Cancel me');
        await waitForBatchedUpdatesWithAct();

        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId(testIds.DRAFT_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        });
        expect(screen.queryByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeNull();
    });

    it('keeps the inline selection when the wide bottom composer receives a selection event', async () => {
        // Given an active inline edit and an independent unsent message.
        await seedReportAndActions();
        await setReportActionDraftWithMessage('Original message');
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'New message');
        });
        mockUseResponsiveLayout.mockReturnValue(wideLayout);
        render(<MessageEditLayoutHost layout="wide" />);
        await waitForBatchedUpdatesWithAct();
        const inline = within(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).getByTestId(CONST.COMPOSER.NATIVE_ID);
        const bottom = within(screen.getByTestId(testIds.REPORT_ACTION_COMPOSE)).getByTestId(CONST.COMPOSER.NATIVE_ID);
        fireEvent(inline, 'selectionChange', {nativeEvent: {selection: {start: 4, end: 7}}});
        await waitForBatchedUpdatesWithAct();
        const inlineComposer = within(screen.getByTestId(testIds.REPORT_ACTION_ITEM_MESSAGE_EDIT)).UNSAFE_getByType(Composer);
        expect(inlineComposer.props.selection).toMatchObject({start: 4, end: 7});

        // When the user places the cursor in the other input.
        fireEvent(bottom, 'selectionChange', {nativeEvent: {selection: {start: 2, end: 2}}});
        await waitForBatchedUpdatesWithAct();

        // Then the edited message still owns its selection.
        expect(inlineComposer.props.selection).toMatchObject({start: 4, end: 7});
    });

    it('lets the user cancel a visible report edit whose action is missing', async () => {
        // Given an edit draft whose underlying action has yet to load.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${defaultReport.reportID}`, defaultReport);
        });
        await setReportActionDraftWithMessage('Orphan draft');
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: 'common.saveChanges'})).toBeDisabled();

        // When the user cancels the edit.
        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await waitForBatchedUpdatesWithAct();

        // Then the user's draft disappears and the normal input returns.
        expect(await getReportActionDraftMessage(defaultReport.reportID, commentAction.reportActionID)).toBeUndefined();
        expect(screen.queryByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER)).toBeNull();
    });

    it('keeps the edited message when a normal draft syncs from a different tab', async () => {
        // Given a narrow composer editing a message in a mounted report.
        await seedReportAndActions();
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        await setReportActionDraftWithMessage('Edited message in progress');
        await waitForBatchedUpdatesWithAct();
        const bottom = within(screen.getByTestId(testIds.REPORT_ACTION_COMPOSE)).getByTestId(CONST.COMPOSER.NATIVE_ID);
        expect(bottom.props.value).toBe('Edited message in progress');

        // When the independent new-comment draft changes in Onyx, as with another tab.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`, 'New comment from another tab');
        });
        await waitForBatchedUpdatesWithAct();

        // Then the edit buffer and its persisted text still belong to the original message.
        expect(bottom.props.value).toBe('Edited message in progress');
        expect(await getReportActionDraftMessage(defaultReport.reportID, commentAction.reportActionID)).toBe('Edited message in progress');

        fireEvent.press(screen.getByTestId(testIds.MESSAGE_EDIT_CANCEL_MAIN_COMPOSER));
        await waitForBatchedUpdatesWithAct();
        expect(bottom.props.value).toBe('New comment from another tab');
    });

    it('keeps the edited message when the user starts editing before their new-comment draft saves', async () => {
        // Given a narrow composer with a new message whose debounced write is still pending.
        await seedReportAndActions();
        renderNarrowMessageCompose();
        await waitForBatchedUpdatesWithAct();
        const bottom = within(screen.getByTestId(testIds.REPORT_ACTION_COMPOSE)).getByTestId(CONST.COMPOSER.NATIVE_ID);
        fireEvent.changeText(bottom, 'Unsent new comment');

        // When Edit opens another message and the original write lands.
        await setReportActionDraftWithMessage('Original message to edit');
        await act(async () => {
            await jest.advanceTimersByTimeAsync(1);
        });
        expect(screen.getByTestId(testIds.EDITING_MESSAGE_ACTION_ROW)).toBeOnTheScreen();
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`)).toBeFalsy();
        expect(bottom.props.value).toBe('Original message to edit');
        await act(async () => {
            jest.advanceTimersByTime(CONST.TIMING.DRAFT_SAVE_DEBOUNCE_TIME + 1);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the original draft is saved separately from the edit.
        expect(bottom.props.value).toBe('Original message to edit');
        expect(await getReportActionDraftMessage(defaultReport.reportID, commentAction.reportActionID)).toBe('Original message to edit');
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${defaultReport.reportID}`)).toBe('Unsent new comment');
    });
});
