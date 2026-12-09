import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';

import createMock from '../../utils/createMock';

// The runtime mock still targets the path react-native loads. A type import of that path fails once main drops the legacy deep-import condition.
type TurboModuleRegistryModule = {
    get: (name: string) => {setHtmlAndText?: () => void} | null;
};

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));
jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const mockWrites: string[][] = [];
let mockNativeClipboard: {setHtmlAndText?: () => void} | null = {setHtmlAndText: () => {}};

jest.mock('@react-native-clipboard/clipboard', () => ({
    __esModule: true,
    default: {
        setString: (text: string) => {
            mockWrites.push(['text', text]);
        },
        setHtmlAndText: (html: string, text: string) => {
            mockWrites.push(['html+text', html, text]);
        },
    },
}));

jest.mock('react-native/Libraries/TurboModule/TurboModuleRegistry', () => {
    const actual = jest.requireActual<TurboModuleRegistryModule>('react-native/Libraries/TurboModule/TurboModuleRegistry');
    return {...actual, get: (name: string) => (name === 'RNCClipboard' ? mockNativeClipboard : actual.get(name))};
});

const RICH_HTML = '<strong>hello</strong> <a href="https://expensify.com">Expensify</a>';
const READABLE_PLAIN = 'hello Expensify';

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');
const copyMessageAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_MESSAGE);
if (!copyMessageAction || !('onPress' in copyMessageAction)) {
    throw new Error('Copy message context menu action was not found');
}

type CopyMessagePayload = Parameters<typeof copyMessageAction.onPress>[1];
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub returns only the key.
const translateKey = <TPath extends TranslationPaths>(path: TPath, ..._parameters: TranslationParameters<TPath>): string => path;

const createPayload = (overrides: Parameters<typeof createMock<CopyMessagePayload>>[0]): CopyMessagePayload =>
    createMock<CopyMessagePayload>({
        report: {},
        originalReport: {},
        currentUserPersonalDetails: {accountID: 1, login: 'user@expensify.com', email: 'user@expensify.com'},
        translate: translateKey,
        ...overrides,
    });

describe('native Copy message clipboard', () => {
    beforeEach(() => {
        mockWrites.length = 0;
        mockNativeClipboard = {setHtmlAndText: () => {}};
    });

    it.each([
        ['an ordinary comment', createPayload({reportAction: {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{html: RICH_HTML}]}, selection: ''})],
        ['an explicit selection', createPayload({reportAction: {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{html: '<div>other</div>'}]}, selection: RICH_HTML})],
    ])('publishes HTML and readable text together for %s', (_label, payload) => {
        // Given formatted message HTML whose link label is not the URL
        // When Copy message runs through the real native formatter and clipboard adapter
        copyMessageAction.onPress(false, payload);

        // Then one rich write must carry both flavors, because a later plain write would replace the HTML
        expect(mockWrites).toEqual([['html+text', RICH_HTML, READABLE_PLAIN]]);
    });

    it('publishes the same flavors for a modified expense that contains a link', () => {
        // Given a modified-expense action whose visible message is HTML with a named link
        const payload = createPayload({
            reportAction: {
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                message: {receiptAdded: true},
            },
        });
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub returns markup for one key.
        payload.translate = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => (String(path) === 'iou.addedReceipt' ? RICH_HTML : path);

        // When Copy message runs, because a modified expense goes through the same HTML path as a comment
        copyMessageAction.onPress(false, payload);

        // Then the expense link is available to a rich consumer and the readable words to a plain consumer
        expect(mockWrites).toEqual([['html+text', RICH_HTML, READABLE_PLAIN]]);
    });

    it('copies a generated name containing markup characters literally', () => {
        // Given a system message whose value is plain text that only looks like markup
        const payload = createPayload({
            reportAction: {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME,
                message: {oldName: '<Team>', newName: 'Ops'},
            },
        });
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub returns the fixture text.
        payload.translate = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string =>
            String(path) === 'workspaceActions.renamedWorkspaceNameAction' ? 'Ops <Team>' : path;

        // When Copy message runs, because a generated system message takes the plain-text path, not the HTML one
        copyMessageAction.onPress(false, payload);

        // Then the angle brackets stay literal, because parsing them as HTML would drop the name
        expect(mockWrites).toEqual([['text', 'Ops <Team>']]);
    });

    it('copies plain text on a binary whose native clipboard lacks the HTML method', () => {
        // Given new JavaScript on an older binary, where the patched wrapper exists but the native method does not
        mockNativeClipboard = {};

        // When Copy message runs, because the capability check decides between the rich and plain writes
        copyMessageAction.onPress(false, createPayload({reportAction: {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{html: RICH_HTML}]}, selection: ''}));

        // Then the readable text is still copied, because calling the missing native method would throw
        expect(mockWrites).toEqual([['text', READABLE_PLAIN]]);
    });
});
