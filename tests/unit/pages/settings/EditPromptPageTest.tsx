import {act, fireEvent, render} from '@testing-library/react-native';

import type {FormOnyxValues} from '@components/Form/types';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useOnyx from '@hooks/useOnyx';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';

import {updateAgentPrompt} from '@libs/actions/Agent';
import type * as GetElementValueModule from '@libs/getElementValue';
import type {EventHandler} from '@libs/KeyboardShortcut';
import type * as BindHandlerToKeydownEventWebModule from '@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import EditPromptPage from '@pages/settings/Agents/Fields/DynamicEditPromptPage';
import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {Platform, View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

let mockSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM>) => void;
let mockBack: () => void;

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'home'));

const mockPromptMount = jest.fn();
const mockPromptProps = jest.fn<void, [{onFocus?: () => void; onBlur?: () => void; onValueChange?: (value: unknown) => void; maxLength?: number}]>();

jest.mock('@pages/settings/Agents/scrollToMultilineInput', () => jest.fn());

jest.mock('@hooks/useIsInLandscapeMode', () => jest.fn(() => false));

const mockScrollWithKeyboard = jest.fn();
jest.mock('@hooks/useKeyboardDrivenScroll', () => jest.fn(() => mockScrollWithKeyboard));

const mockResetScrollOnKeyboardReopen = jest.fn();
jest.mock('@hooks/useScrollOnKeyboardReopen', () => jest.fn(() => mockResetScrollOnKeyboardReopen));

jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());

// Jest resolves the native shortcut binder, which never prevents a default, so the web one is loaded by its file name.
const {default: bindHandlerToKeydownEvent} = jest.requireActual<typeof BindHandlerToKeydownEventWebModule>('@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index.web.ts');

// Jest resolves the native file, which never finds a value, while the Ctrl+Enter tests type into a DOM editor
jest.mock('@libs/getElementValue', () => jest.requireActual<typeof GetElementValueModule>('@libs/getElementValue/index.web'));

jest.mock('@userActions/Agent', () => ({
    updateAgentPrompt: jest.fn(),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => ({}),
                },
            ),
    ),
);

jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined, {status: 'loaded'}]));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        useIsFocused: () => true,
        useRoute: jest.fn(() => ({name: '', key: '', params: {}})),
    };
});

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => {
    function MockHeader({title, onBackButtonPress}: {title: string; onBackButtonPress: () => void}) {
        mockBack = onBackButtonPress;
        return title;
    }
    return MockHeader;
});

let mockShouldScrollChildToFocus: boolean | undefined;

jest.mock('@components/Form/FormProvider', () => {
    function MockFormProvider({children, onSubmit, shouldScrollChildToFocus}: {children: React.ReactNode; onSubmit: typeof mockSubmit; shouldScrollChildToFocus?: boolean}) {
        mockSubmit = onSubmit;
        mockShouldScrollChildToFocus = shouldScrollChildToFocus;
        return children;
    }
    return MockFormProvider;
});

jest.mock('@components/Form/InputWrapper', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    function MockInputWrapper({inputID, defaultValue, ...props}: {inputID: string; defaultValue?: string; onFocus?: () => void; onBlur?: () => void; maxLength?: number}) {
        mockPromptProps(props);
        useEffect(() => {
            mockPromptMount();
        }, []);
        return `${inputID}::${defaultValue ?? ''}`;
    }
    return MockInputWrapper;
});

const mockUseOnyx = jest.mocked(useOnyx);

const TEST_ACCOUNT_ID = 12345;

type EditPromptPageRoute = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT>['route'];
type EditPromptPageNavigation = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT>['navigation'];

const mockRoute = createMock<EditPromptPageRoute>({params: {accountID: TEST_ACCOUNT_ID}});

/** Presses Ctrl+Enter on the target and runs the page's shortcut through the web shortcut binder, as KeyboardShortcut does in the capture phase. */
function pressCtrlEnter(target: HTMLElement): KeyboardEvent {
    const [, callback, config] = jest.mocked(useKeyboardShortcut).mock.lastCall ?? [];
    if (!callback) {
        throw new Error('Ctrl+Enter shortcut not registered');
    }
    const handler: EventHandler = {
        id: 'edit-prompt-ctrl-enter',
        callback,
        captureOnInputs: config?.captureOnInputs ?? true,
        shouldPreventDefault: config?.shouldPreventDefault ?? true,
        shouldBubble: false,
        excludedNodes: [],
        shouldStopPropagation: false,
    };
    const runShortcut = (event: KeyboardEvent) => bindHandlerToKeydownEvent((key: string) => key, {Enter: [handler]}, {input: 'Enter'}, event);
    document.addEventListener('keydown', runShortcut, {capture: true, once: true});
    const event = new KeyboardEvent('keydown', {key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true});
    target.dispatchEvent(event);
    return event;
}
const mockSetParams = jest.fn();
const mockNavigation = createMock<EditPromptPageNavigation>({setParams: mockSetParams});

describe('EditPromptPage', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.clearAllMocks();
        mockUseOnyx.mockReturnValue([undefined, {status: 'loaded'}]);
    });

    it('keeps the prompt mounted when rotating on native', () => {
        // Given a native prompt editor in portrait, remounting would discard the input's focus and selection.
        const platform = jest.replaceProperty(Platform, 'OS', 'ios');
        const mockLandscape = jest.mocked(useIsInLandscapeMode);
        mockLandscape.mockReturnValue(false);
        const page = (
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />
        );
        const {rerender} = render(page);
        expect(mockPromptMount).toHaveBeenCalledTimes(1);

        // When the device rotates to landscape and back while the editor is open.
        mockLandscape.mockReturnValue(true);
        rerender(React.cloneElement(page));
        mockLandscape.mockReturnValue(false);
        rerender(React.cloneElement(page));

        // Then the original input survives both layout changes, preserving native editing state.
        expect(mockPromptMount).toHaveBeenCalledTimes(1);
        platform.restore();
    });

    it('brings the prompt back on typing, once the user dragged it away', () => {
        // Given the prompt being edited in the scrollable layout
        const platform = jest.replaceProperty(Platform, 'OS', 'ios');
        render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );
        jest.mocked(scrollToMultilineInput).mockClear();

        // When the user types, which sends no focus event
        act(() => mockPromptProps.mock.lastCall?.[0].onValueChange?.('New text'));

        // Then the prompt asks for a scroll that only runs after a drag, so typing in place leaves the page still
        expect(scrollToMultilineInput).toHaveBeenLastCalledWith(expect.anything(), true, 0, {shouldScrollOnlyAfterDrag: true, minVisibleHeight: 0});
        platform.restore();
    });

    it('reveals the focused prompt after rotation changes its layout', () => {
        // Given an iOS prompt that is being edited, focus will survive rotation.
        const platform = jest.replaceProperty(Platform, 'OS', 'ios');
        const {UNSAFE_getAllByType: getAllByType} = render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );
        act(() => mockPromptProps.mock.lastCall?.[0].onFocus?.());
        jest.mocked(scrollToMultilineInput).mockClear();
        const promptContainer = getAllByType(View).find((view) => {
            const child: unknown = view.props.children;
            return React.isValidElement<{inputID?: string}>(child) && child.props.inputID === 'prompt';
        });
        if (!promptContainer) {
            throw new Error('Prompt container not found');
        }

        // When rotation moves the still-focused field, the updated offset must be used without another focus event.
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 120, width: 600, height: 76}}});

        // Then the field is revealed using the newly measured position, also after a drag, since the user is still editing it.
        expect(scrollToMultilineInput).toHaveBeenLastCalledWith(expect.anything(), true, 120, {shouldIgnoreEarlierDrag: true, minVisibleHeight: 76});

        // When editing ends, later layout changes should preserve the user's scroll position.
        act(() => mockPromptProps.mock.lastCall?.[0].onBlur?.());
        jest.mocked(scrollToMultilineInput).mockClear();
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 180, width: 300, height: 200}}});

        // Then the page does not scroll to an unfocused field.
        expect(scrollToMultilineInput).not.toHaveBeenCalled();
        platform.restore();
    });

    it('scrolls to the prompt again when Android reopens the keyboard without a new focus', () => {
        // Given a measured prompt that is being edited
        const {UNSAFE_getAllByType: getAllByType} = render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );
        const promptContainer = getAllByType(View).find((view) => {
            const child: unknown = view.props.children;
            return React.isValidElement<{inputID?: string}>(child) && child.props.inputID === 'prompt';
        });
        if (!promptContainer) {
            throw new Error('Prompt container not found');
        }
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 120, width: 300, height: 200}}});
        act(() => mockPromptProps.mock.lastCall?.[0].onFocus?.());

        // Then the focus already scrolls, so the keyboard show that follows it must not scroll a second time
        expect(mockResetScrollOnKeyboardReopen).toHaveBeenCalledTimes(1);

        // When Back closes the keyboard and a tap on the still-focused prompt reopens it, which sends no focus event
        const scrollToReopenedInput = jest.mocked(useScrollOnKeyboardReopen).mock.lastCall?.[1];
        act(() => scrollToReopenedInput?.(false));

        // Then the prompt top goes to the keyboard-driven scroll again, so Save is back above the keyboard, unless the window is shorter than the 200 pt prompt
        expect(mockScrollWithKeyboard).toHaveBeenLastCalledWith(120, {shouldIgnoreEarlierDrag: true, minVisibleHeight: 200});

        // When editing ends
        act(() => mockPromptProps.mock.lastCall?.[0].onBlur?.());

        // Then a pending reopen scroll is dropped, like DescribeRuleForm does on blur
        expect(mockResetScrollOnKeyboardReopen).toHaveBeenCalledTimes(2);
    });

    it("keeps Android's own scroll to the focused input, for Tab and for a window shorter than the prompt", () => {
        // Given the custom instructions form, whose prompt leaves a window shorter than itself, e.g. landscape, to Android's own scroll to the caret
        // When the page renders
        render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );

        // Then the form keeps the default, so that fallback and hardware Tab to Save still work
        expect(mockShouldScrollChildToFocus).toBeUndefined();
    });

    it('leaves Ctrl+Enter to the browser when focus is outside the prompt editor on web', () => {
        // Given the page on web, where Ctrl+Enter can be pressed while focus is on the page itself rather than in the editor
        const platform = jest.replaceProperty(Platform, 'OS', 'web');
        const onError = jest.fn();
        window.addEventListener('error', onError);
        render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );

        // When Ctrl+Enter is pressed with nothing but the page body focused
        const event = pressCtrlEnter(document.body);

        // Then the shortcut neither fails nor takes the key from the browser, because there is no prompt to save
        expect(onError).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
        window.removeEventListener('error', onError);
        platform.restore();
    });

    it('handles Ctrl+Enter in the prompt editor on web', () => {
        // Given the page on web, where the markdown prompt editor is a contenteditable element that keeps its text in `value`
        const platform = jest.replaceProperty(Platform, 'OS', 'web');
        render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );
        const editor = document.createElement('div');
        editor.contentEditable = 'true';
        Object.assign(editor, {value: 'New prompt'});
        document.body.appendChild(editor);

        // When Ctrl+Enter is pressed in the editor
        const event = pressCtrlEnter(editor);

        // Then the page takes the key, so the browser does not also act on it
        expect(event.defaultPrevented).toBe(true);
        editor.remove();
        platform.restore();
    });

    it('renders page title', () => {
        const {toJSON} = render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );

        expect(JSON.stringify(toJSON())).toContain('editAgentPromptPage.title');
    });

    it('renders prompt as default value in InputWrapper', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`) {
                return [{prompt: 'Old prompt'}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {toJSON} = render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );

        expect(JSON.stringify(toJSON())).toContain('prompt::Old prompt');
    });
    it.each([false, true])('saves and returns to the resolved agent when mapping arrives before mount: %s', async (mappingExistsOnMount) => {
        // Given the real agent instructions are saved while a route can still hold the temporary accountID
        const optimisticAccountID = 7234567890123456;
        const realAccountID = 13001;
        const backPath = createDynamicRoute(DYNAMIC_ROUTES.AGENT_EDIT.getRoute(realAccountID), ROUTES.SETTINGS_AGENTS);
        await Onyx.clear();
        await Onyx.multiSet({
            // This tab holds the real agent's record and server details, so it can save
            [`${ONYXKEYS.COLLECTION.AGENT}${realAccountID}` as const]: {prompt: 'Saved prompt'},
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[realAccountID]: {accountID: realAccountID, displayName: 'Saved name', login: 'agent+13001@expensify.ai'}},
            [ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING]: mappingExistsOnMount ? {[optimisticAccountID]: realAccountID} : {},
        });
        mockUseOnyx.mockImplementation(jest.requireActual<{default: typeof useOnyx}>('@hooks/useOnyx').default);
        jest.mocked(useDynamicBackPath).mockReturnValue(backPath);
        // When the route opens, its mapping may already exist or arrive after mount
        render(
            <EditPromptPage
                route={createMock<EditPromptPageRoute>({params: {accountID: optimisticAccountID}})}
                navigation={mockNavigation}
            />,
        );
        await act(async () => waitForBatchedUpdates());
        if (!mappingExistsOnMount) {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING, {[optimisticAccountID]: realAccountID});
                await waitForBatchedUpdates();
            });
        }

        // Then route repair, Save and Back all use the same resolved agent
        expect(mockSetParams).toHaveBeenCalledWith({accountID: String(realAccountID)});
        act(() => mockSubmit({prompt: 'Updated value'}));
        expect(updateAgentPrompt).toHaveBeenCalledWith(realAccountID, 'Updated value', 'Saved prompt');
        expect(Navigation.goBack).toHaveBeenLastCalledWith(backPath);
        jest.mocked(Navigation.goBack).mockClear();
        act(() => mockBack());
        expect(Navigation.goBack).toHaveBeenCalledWith(backPath);
    });

    it('allows a prompt longer than a chat comment', () => {
        // Given the prompt editor, which uses a markdown input that otherwise falls back to the chat comment limit
        // When the page renders
        render(
            <EditPromptPage
                route={mockRoute}
                navigation={mockNavigation}
            />,
        );

        // Then the prompt input uses the agent prompt limit, so a prompt longer than a chat comment is not cut off
        expect(mockPromptProps.mock.lastCall?.[0].maxLength).toBe(CONST.AGENT_PROMPT_MAX_LENGTH);
    });

    it('does not save while the new agent is still settling in this tab', async () => {
        const optimisticAccountID = 7234567890123498;
        const realAccountID = 15001;
        await Onyx.clear();
        // Given a second tab that knows the new agent's real accountID and holds its server details, but not its record yet,
        // so a save could write into a record this tab doesn't hold
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}` as const]: {prompt: 'Pending prompt', fallbackDisplayName: 'Pending name'},
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[realAccountID]: {accountID: realAccountID, displayName: 'Created name', login: 'agent+15001@expensify.ai'}},
            [ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING]: {[optimisticAccountID]: realAccountID},
        });
        mockUseOnyx.mockImplementation(jest.requireActual<{default: typeof useOnyx}>('@hooks/useOnyx').default);
        render(
            <EditPromptPage
                route={createMock<EditPromptPageRoute>({params: {accountID: optimisticAccountID}})}
                navigation={mockNavigation}
            />,
        );
        await act(async () => waitForBatchedUpdates());

        // When the user saves new instructions
        act(() => mockSubmit({prompt: 'Updated prompt'}));

        // Then nothing is saved until this tab holds the real agent's record
        expect(updateAgentPrompt).not.toHaveBeenCalled();
    });
});
