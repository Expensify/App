/** Executes Composer platform refs, animated clearing and focus-command consumers. */
import {act, render, renderHook, waitFor} from '@testing-library/react-native';

import type * as ImplementationModule from '@components/Composer/implementation/index';
import type * as ImplementationNativeModule from '@components/Composer/implementation/index.native';
import NativeComposer from '@components/Composer/implementation/index.native';
import type {ComposerProps, ComposerRef} from '@components/Composer/types';
import RNMarkdownTextInput from '@components/RNMarkdownTextInput';

import type * as UseBlurOnKeyboardHideModule from '@hooks/useBlurOnKeyboardHide';
import type * as UseHtmlPasteModule from '@hooks/useHtmlPaste/index.web.ts';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useMarkdownStyle from '@hooks/useMarkdownStyle';
import type * as UsePersonalDetailsModule from '@hooks/usePersonalDetails';

import {composerFocusKeepFocusOn} from '@libs/actions/InputFocus/index.web';
import {getBrowser, isMobileChrome} from '@libs/Browser';
import type * as ComponentUtilsModule from '@libs/ComponentUtils/index';
import type * as ComponentUtilsNativeModule from '@libs/ComponentUtils/index.native';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import preventFirstResponder from '@libs/preventTextInputFocusOnFirstResponderOnce/index.ios';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import type * as ComposerContextModule from '@pages/inbox/report/ReportActionCompose/ComposerContext';
import ComposerWithSuggestions from '@pages/inbox/report/ReportActionCompose/ComposerWithSuggestions';
import type {ComposerWithSuggestionsRef} from '@pages/inbox/report/ReportActionCompose/ComposerWithSuggestions';
import updateNativeTextInputValue from '@pages/inbox/report/ReportActionCompose/updateNativeTextInputValue/index.ios';
import type * as UseComposerSuggestionsModule from '@pages/inbox/report/ReportActionCompose/useComposerSuggestions';
import type * as UseEditComposerToggleModule from '@pages/inbox/report/ReportActionCompose/useEditComposerToggle';
import type * as ReportActionEditMessageContextModule from '@pages/inbox/report/ReportActionEditMessageContext';
import type * as UseDebouncedSaveDraftModule from '@pages/inbox/report/useDebouncedSaveDraft';
import type * as UseDebouncedSaveReportActionDraftModule from '@pages/inbox/report/useDebouncedSaveReportActionDraft';

import type * as ReportModule from '@userActions/Report';
import {saveReportActionDraft, saveReportDraftComment} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Modal, PersonalDetailsList, ReportAction, ReportAttributesDerivedValue} from '@src/types/onyx';

import type * as MarkdownTextInputWebModule from '@expensify/react-native-live-markdown/lib/typescript/src/MarkdownTextInput.web';
import type * as ReactNavigationModule from '@react-navigation/native';
import type {ComponentRef} from 'react';
import type {TextInput, TextInputKeyPressEvent, TextInputSelectionChangeEvent} from 'react-native';
import type * as UseAnimatedRefModule from 'react-native-reanimated/lib/typescript/hook/useAnimatedRef';

import React, {act as actDOM} from 'react';
import {createRoot} from 'react-dom/client';
import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';
import {dispatchCommand, useAnimatedRef} from 'react-native-reanimated';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockShouldMountComposer = true;
let mockShouldUseNativeComposer = false;
let mockComposerText = '';
let mockMarkdownInput: ComponentRef<typeof TextInput> | (HTMLDivElement & Pick<ComponentRef<typeof TextInput>, 'clear' | 'isFocused'>) | null = null;
let mockLastEditableAction: ReportAction | undefined;
let mockPersonalDetailsList: PersonalDetailsList | undefined;
let mockReportAttributes: ReportAttributesDerivedValue = {reports: {}, locale: null};
// The mocked useOnyx reads its values from here, so a test can change a key and see which components render again, as after an Onyx write
const mockOnyxValues = new Map<string, unknown>();
const mockOnyxListeners = new Set<() => void>();
const WebComposer = jest.requireActual<typeof ImplementationModule>('@components/Composer/implementation/index.web.tsx').default;
const {forceClearInput: clearWebInput} = jest.requireActual<typeof ComponentUtilsModule>('@libs/ComponentUtils/index.ts');
const mockResetScroll = jest.fn<
    ReturnType<ReturnType<typeof UseComposerSuggestionsModule.default>['resetScrollPosition']>,
    Parameters<ReturnType<typeof UseComposerSuggestionsModule.default>['resetScrollPosition']>
>();
const mockSuggestionsRef = {current: null};
const {forceClearInput: clearNativeInput} = jest.requireActual<typeof ComponentUtilsNativeModule>('@libs/ComponentUtils/index.native.ts');

jest.mock('@components/Composer', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const Web = jest.requireActual<typeof ImplementationModule>('@components/Composer/implementation/index.web.tsx').default;
    const Native = jest.requireActual<typeof ImplementationNativeModule>('@components/Composer/implementation/index.native').default;
    return (props: ComposerProps) => (mockShouldMountComposer ? ReactModule.createElement(mockShouldUseNativeComposer ? Native : Web, {...props, key: props.placeholder}) : null);
});
jest.mock('@components/RNMarkdownTextInput', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    return jest.fn((props: Parameters<typeof RNMarkdownTextInput>[0]) => ReactModule.createElement('MarkdownInput', {ref: props.ref}));
});
jest.mock('@expensify/react-native-live-markdown/lib/commonjs/web/MarkdownTextInput.css', () => ({}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => undefined}));
jest.mock('@components/WideRHPContextProvider', () => ({useWideRHPState: () => ({superWideRHPRouteKeys: [], wideRHPRouteKeys: []})}));
jest.mock('@hooks/useTheme', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useStyleUtils', () => () => ({
    getComposeTextAreaPadding: () => ({}),
    getComposerMaxHeightStyle: () => ({}),
    getContainerComposeStyles: () => ({paddingVertical: 0}),
}));
// The web composer calls this hook on every render, so its calls count how often the composer renders
jest.mock('@hooks/useMarkdownStyle', () => jest.fn(() => ({})));
jest.mock('@hooks/useIsScrollBarVisible', () => () => false);
jest.mock('@hooks/useBlurOnKeyboardHide', () => jest.fn<ReturnType<typeof UseBlurOnKeyboardHideModule.default>, Parameters<typeof UseBlurOnKeyboardHideModule.default>>());
jest.mock('@hooks/useIsInLandscapeMode', () => jest.fn(() => false));
jest.mock('@hooks/useOnyx', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const subscribe = (listener: () => void) => {
        mockOnyxListeners.add(listener);
        return () => {
            mockOnyxListeners.delete(listener);
        };
    };
    return (key: string) => [ReactModule.useSyncExternalStore(subscribe, () => mockOnyxValues.get(key))];
});
// The real selector runs on this list, so the ArrowUp test can check which users the composer resolves
jest.mock('@hooks/usePersonalDetails', () => ({
    ...jest.requireActual<typeof UsePersonalDetailsModule>('@hooks/usePersonalDetails'),
    // Reads the list like the mocked useOnyx reads its keys, so a test can change the list and see which components render again
    useAllPersonalDetails: (selector?: (personalDetailsList: PersonalDetailsList | undefined) => unknown) => {
        const personalDetailsList = jest.requireActual<typeof React>('react').useSyncExternalStore(
            (listener: () => void) => {
                mockOnyxListeners.add(listener);
                return () => {
                    mockOnyxListeners.delete(listener);
                };
            },
            () => mockPersonalDetailsList,
        );
        return [selector ? selector(personalDetailsList) : personalDetailsList];
    },
    // Mention names resolve against the live list, so the composer's name map reads this one
    useAllPersonalDetailsWithoutSnapshots: (selector?: (personalDetailsList: PersonalDetailsList | undefined) => unknown) => [
        selector ? selector(mockPersonalDetailsList) : mockPersonalDetailsList,
    ],
}));
jest.mock('@hooks/useHtmlPaste', () => jest.requireActual<typeof UseHtmlPasteModule>('@hooks/useHtmlPaste/index.web.ts'));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useIsInSidePanel', () => () => false);
jest.mock('@hooks/useLocalize', () => () => ({preferredLocale: 'en', translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: false}));
jest.mock('@hooks/useSidePanelState', () => () => ({isSidePanelHiddenOrLargeScreen: true, shouldHideSidePanel: false}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationModule>('@react-navigation/native'),
    useIsFocused: () => true,
    useRoute: () => ({name: 'Report', key: 'report'}),
    useNavigation: () => ({addListener: () => () => {}}),
}));
jest.mock('@libs/Browser', () => ({isMobileSafari: () => false, isSafari: () => false, isMobileChrome: jest.fn(() => false), getBrowser: jest.fn(() => 'chrome')}));
jest.mock('@libs/ComponentUtils', () => jest.requireActual<typeof ComponentUtilsModule>('@libs/ComponentUtils/index.ts'));
jest.mock('@libs/Navigation/TransitionTracker', () => ({runAfterTransitions: jest.fn(() => ({cancel: jest.fn<void, []>()}))}));
jest.mock('@libs/canFocusInputOnScreenFocus', () => () => false);
jest.mock('@libs/willBlurTextInputOnTapOutside', () => () => false);
jest.mock('@pages/Share/getFileSize', () => () => Promise.resolve(7));
jest.mock('@libs/ReportAttributesCache', () => ({getLastComputedReportAttributes: () => mockReportAttributes}));
const mockGetImageSize = jest.fn<Promise<{width: number; height: number; rotation?: number}>, [string]>(() => Promise.resolve({width: 640, height: 480}));
jest.mock('react-native-image-size', () => ({
    __esModule: true,
    default: {getSize: (uri: string) => mockGetImageSize(uri)},
}));
// Jest resolves the iOS/web variant, which leaves the reported size as is, so use the Android one that applies the rotation.
jest.mock('@libs/cropOrRotateImage/getDeviceOrientationAwareImageSize', () =>
    jest.requireActual<Record<string, unknown>>('@libs/cropOrRotateImage/getDeviceOrientationAwareImageSize/index.android'),
);
jest.mock('@pages/inbox/report/ReportActionEditMessageContext', () => ({
    useReportActionActiveEditActions: () => ({
        setEditingMessage: jest.fn<
            ReturnType<ReturnType<typeof ReportActionEditMessageContextModule.useReportActionActiveEditActions>['setEditingMessage']>,
            Parameters<ReturnType<typeof ReportActionEditMessageContextModule.useReportActionActiveEditActions>['setEditingMessage']>
        >(),
        setCurrentEditMessageSelection: jest.fn<
            ReturnType<ReturnType<typeof ReportActionEditMessageContextModule.useReportActionActiveEditActions>['setCurrentEditMessageSelection']>,
            Parameters<ReturnType<typeof ReportActionEditMessageContextModule.useReportActionActiveEditActions>['setCurrentEditMessageSelection']>
        >(),
    }),
}));
jest.mock('@pages/inbox/report/useDebouncedSaveDraft', () => () => ({
    saveDraft: jest.fn<ReturnType<ReturnType<typeof UseDebouncedSaveDraftModule.default>['saveDraft']>, Parameters<ReturnType<typeof UseDebouncedSaveDraftModule.default>['saveDraft']>>(),
    isSavePending: {current: false},
}));
jest.mock('@pages/inbox/report/useDebouncedSaveReportActionDraft', () => () => ({
    saveDraft: jest.fn<
        ReturnType<ReturnType<typeof UseDebouncedSaveReportActionDraftModule.default>['saveDraft']>,
        Parameters<ReturnType<typeof UseDebouncedSaveReportActionDraftModule.default>['saveDraft']>
    >(),
    isSavePending: {current: false},
    cancelSaveDraft: jest.fn<void, []>(),
}));
jest.mock('@pages/inbox/report/useDraftMessageVideoAttributeCache', () => () => {});
jest.mock('@pages/inbox/report/useShouldEditInComposer', () => () => false);
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerContext', () => ({
    useComposerText: () => mockComposerText,
    useComposerActions: () => ({
        setText: jest.fn<
            ReturnType<ReturnType<typeof ComposerContextModule.useComposerActions>['setText']>,
            Parameters<ReturnType<typeof ComposerContextModule.useComposerActions>['setText']>
        >(),
    }),
    useComposerEditState: () => ({editingState: 'off', effectiveDraft: null}),
    toSuggestionHotkeyEvent: jest.requireActual<typeof ComposerContextModule>('@pages/inbox/report/ReportActionCompose/ComposerContext').toSuggestionHotkeyEvent,
}));
jest.mock('@pages/inbox/report/ReportActionCompose/useComposerSuggestions', () => () => ({
    measureParentContainerAndReportCursor: jest.fn<
        ReturnType<ReturnType<typeof UseComposerSuggestionsModule.default>['measureParentContainerAndReportCursor']>,
        Parameters<ReturnType<typeof UseComposerSuggestionsModule.default>['measureParentContainerAndReportCursor']>
    >(),
    onSaveScrollAndHideSuggestionMenu: jest.fn<
        ReturnType<ReturnType<typeof UseComposerSuggestionsModule.default>['onSaveScrollAndHideSuggestionMenu']>,
        Parameters<ReturnType<typeof UseComposerSuggestionsModule.default>['onSaveScrollAndHideSuggestionMenu']>
    >(),
    resetScrollPosition: mockResetScroll,
    raiseIsScrollLayoutTriggered: jest.fn<
        ReturnType<ReturnType<typeof UseComposerSuggestionsModule.default>['raiseIsScrollLayoutTriggered']>,
        Parameters<ReturnType<typeof UseComposerSuggestionsModule.default>['raiseIsScrollLayoutTriggered']>
    >(),
}));
jest.mock('@pages/inbox/report/ReportActionCompose/useEditComposerToggle', () =>
    jest.fn<ReturnType<typeof UseEditComposerToggleModule.default>, Parameters<typeof UseEditComposerToggleModule.default>>(),
);
jest.mock('@pages/inbox/report/ReportActionCompose/useLastEditableAction', () => () => mockLastEditableAction);
jest.mock('@pages/inbox/report/ReportActionCompose/Suggestions', () => () => null);
jest.mock('@pages/inbox/report/ReportActionCompose/SilentCommentUpdater', () => () => null);
jest.mock('@userActions/Report', () => ({
    broadcastUserIsTyping: jest.fn<ReturnType<typeof ReportModule.broadcastUserIsTyping>, Parameters<typeof ReportModule.broadcastUserIsTyping>>(),
    saveReportActionDraft: jest.fn<ReturnType<typeof ReportModule.saveReportActionDraft>, Parameters<typeof ReportModule.saveReportActionDraft>>(),
    saveReportDraftComment: jest.fn<ReturnType<typeof ReportModule.saveReportDraftComment>, Parameters<typeof ReportModule.saveReportDraftComment>>(),
}));
jest.mock('@userActions/Modal', () => ({areAllModalsHidden: () => true}));

/** Changes what the mocked useOnyx returns for a key, and renders again every component that reads it. */
function setMockOnyxValue(key: string, value: unknown) {
    mockOnyxValues.set(key, value);
    for (const listener of mockOnyxListeners) {
        listener();
    }
}

/** Changes the list the mocked useAllPersonalDetails returns, and renders again every component that reads it. */
function setMockPersonalDetailsList(personalDetailsList: PersonalDetailsList | undefined) {
    mockPersonalDetailsList = personalDetailsList;
    for (const listener of mockOnyxListeners) {
        listener();
    }
}

function markdownProps() {
    const props = jest.mocked(RNMarkdownTextInput).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected actual Composer to render markdown input');
    }
    return props;
}

function renderNativeComposerForPaste(onPasteFile: NonNullable<ComposerProps['onPasteFile']>) {
    mockMarkdownInput = createMock<ComponentRef<typeof TextInput>>({isFocused: () => false});
    render(<NativeComposer onPasteFile={onPasteFile} />, {createNodeMock: () => mockMarkdownInput});
    const paste = markdownProps().onPaste;
    if (!paste) {
        throw new Error('Expected native paste callback');
    }
    return paste;
}

function webMarkdownInput(value?: string) {
    // Live-markdown augments its actual div with clear/isFocused and may omit value before parsing.
    const div = Object.assign(document.createElement('div'), {
        clear: jest.fn(() => {
            div.textContent = '';
        }),
        isFocused: () => document.activeElement === div,
    });
    div.setAttribute('contenteditable', 'true');
    div.tabIndex = 0;
    document.body.appendChild(div);
    if (value !== undefined) {
        Object.assign(div, {value});
    }
    mockMarkdownInput = div;
    return div;
}

function forwardingProps(ref: React.Ref<ComposerWithSuggestionsRef>): Parameters<typeof ComposerWithSuggestions>[0] {
    return {
        reportID: '1',
        onFocus: jest.fn<ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['onFocus']>, Parameters<Parameters<typeof ComposerWithSuggestions>[0]['onFocus']>>(),
        onBlur: jest.fn<ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['onBlur']>, Parameters<Parameters<typeof ComposerWithSuggestions>[0]['onBlur']>>(),
        onValueChange: jest.fn<ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['onValueChange']>, Parameters<Parameters<typeof ComposerWithSuggestions>[0]['onValueChange']>>(),
        isComposerFullSize: false,
        setIsFullComposerAvailable: jest.fn<
            ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['setIsFullComposerAvailable']>,
            Parameters<Parameters<typeof ComposerWithSuggestions>[0]['setIsFullComposerAvailable']>
        >(),
        isMenuVisible: false,
        inputPlaceholder: '',
        onPasteFile: jest.fn<ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['onPasteFile']>, Parameters<Parameters<typeof ComposerWithSuggestions>[0]['onPasteFile']>>(),
        onEnterKeyPress: jest.fn<
            ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['onEnterKeyPress']>,
            Parameters<Parameters<typeof ComposerWithSuggestions>[0]['onEnterKeyPress']>
        >(),
        measureParentContainer: jest.fn<
            ReturnType<Parameters<typeof ComposerWithSuggestions>[0]['measureParentContainer']>,
            Parameters<Parameters<typeof ComposerWithSuggestions>[0]['measureParentContainer']>
        >(),
        suggestionsRef: mockSuggestionsRef,
        isNextModalWillOpenRef: {current: false},
        isGroupPolicyReport: false,
        ref,
    };
}

describe('Composer imperative refs', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockShouldMountComposer = true;
        mockShouldUseNativeComposer = false;
        mockComposerText = '';
        mockLastEditableAction = undefined;
        mockPersonalDetailsList = undefined;
        mockReportAttributes = {reports: {}, locale: null};
        mockOnyxValues.clear();
        jest.mocked(useIsInLandscapeMode).mockReturnValue(false);
        jest.mocked(useAnimatedRef).mockImplementation(jest.requireActual<typeof UseAnimatedRefModule>('react-native-reanimated/src/hook/useAnimatedRef.ts').useAnimatedRef);
        jest.mocked(isMobileChrome).mockReturnValue(false);
        jest.mocked(getBrowser).mockReturnValue(CONST.BROWSER.CHROME);
        jest.spyOn(Onyx, 'set').mockResolvedValue();
    });
    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
        document.body.replaceChildren();
        ReportActionComposeFocusManager.composerRef.current = null;
        ReportActionComposeFocusManager.sidePanelComposerRef.current = null;
    });

    it('observes the installed live-markdown div with value omitted before parsing', () => {
        // Given the installed web producer receives no value, matching an initially uncontrolled composer.
        const LiveMarkdown = jest.requireActual<typeof MarkdownTextInputWebModule>('@expensify/react-native-live-markdown/lib/commonjs/MarkdownTextInput.web.js').default;
        const host = document.createElement('div');
        document.body.appendChild(host);
        const root = createRoot(host);
        const ref = React.createRef<React.ComponentRef<typeof LiveMarkdown>>();
        const parser = jest.fn(() => []);

        // When the actual library attaches its div and runs its initial effects.
        actDOM(() =>
            root.render(
                <LiveMarkdown
                    ref={ref}
                    parser={parser}
                />,
            ),
        );
        const input = host.querySelector('div');
        const commands = ref.current;
        if (!input || !commands) {
            throw new Error('Expected live-markdown host and commands');
        }

        // Then DOM identity and common commands exist while the producer leaves value absent.
        expect(commands).toBe(input);
        expect('value' in input).toBe(false);
        expect(parser).not.toHaveBeenCalled();
        input.textContent = 'unparsed';
        actDOM(() => commands.clear());
        expect(input.textContent).toBe('');
        expect('value' in input).toBe(false);
        actDOM(() => root.unmount());
    });

    it.each(['hello', undefined])('keeps web commands, absent native capabilities and clear order for value %s', (value) => {
        // Given an actual markdown div with either parsed text or the producer's omitted value.
        const input = webMarkdownInput(value);
        const onSelectionChange = jest.fn<ReturnType<NonNullable<ComposerProps['onSelectionChange']>>, Parameters<NonNullable<ComposerProps['onSelectionChange']>>>();
        const onClear = jest.fn<ReturnType<NonNullable<ComposerProps['onClear']>>, Parameters<NonNullable<ComposerProps['onClear']>>>();
        const ref = React.createRef<ComposerRef>();
        render(
            <WebComposer
                ref={ref}
                onSelectionChange={onSelectionChange}
                onClear={onClear}
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        const handle = ref.current;
        if (!handle) {
            throw new Error('Expected web Composer ref');
        }
        const blur = jest.spyOn(input, 'blur');
        const focus = jest.spyOn(input, 'focus');
        input.scrollTop = 23;

        // When common commands and the custom clear sequence execute.
        act(() => {
            handle.focus();
            handle.blur();
            handle.clear();
        });

        // Then clear precedes selection reset and a missing input value is normalized to an empty string.
        expect(focus).toHaveBeenCalledTimes(1);
        expect(blur).toHaveBeenCalledTimes(1);
        expect(handle.isFocused()).toBe(false);
        expect(handle.setSelection).toBeUndefined();
        expect(handle.setNativeProps).toBeUndefined();
        expect(handle.preventFocusOnFirstResponderOnce).toBeUndefined();
        expect('scrollTop' in handle && handle.scrollTop).toBe(23);
        expect(input.clear).toHaveBeenCalledTimes(1);
        expect(onSelectionChange).toHaveBeenCalledWith({nativeEvent: {selection: {start: 0, end: 0}}});
        expect(onClear).toHaveBeenCalledWith(value ?? '');
        const earlierCallOrder1 = input.clear.mock.invocationCallOrder.at(0);
        const laterCallOrder1 = onSelectionChange.mock.invocationCallOrder.at(0);
        if (earlierCallOrder1 === undefined || laterCallOrder1 === undefined) {
            throw new Error('Expected both invocation order values');
        }
        expect(earlierCallOrder1).toBeLessThan(laterCallOrder1);
        const earlierCallOrder2 = onSelectionChange.mock.invocationCallOrder.at(0);
        const laterCallOrder2 = onClear.mock.invocationCallOrder.at(0);
        if (earlierCallOrder2 === undefined || laterCallOrder2 === undefined) {
            throw new Error('Expected both invocation order values');
        }
        expect(earlierCallOrder2).toBeLessThan(laterCallOrder2);
        expect(markdownProps().selection).toEqual({start: 0, end: 0});
    });

    it('preserves raw native identity, top-level commands and non-null callback timing', () => {
        // Given the native markdown input owns the real input commands at its top level.
        const inputClear = jest.fn<ReturnType<ComponentRef<typeof TextInput>['clear']>, Parameters<ComponentRef<typeof TextInput>['clear']>>();
        const inputSetNativeProps = jest.fn<ReturnType<ComponentRef<typeof TextInput>['setNativeProps']>, Parameters<ComponentRef<typeof TextInput>['setNativeProps']>>();
        const inputPreventFocusOnFirstResponderOnce = jest.fn<
            ReturnType<ComponentRef<typeof TextInput>['preventFocusOnFirstResponderOnce']>,
            Parameters<ComponentRef<typeof TextInput>['preventFocusOnFirstResponderOnce']>
        >();
        const input = createMock<ComponentRef<typeof TextInput>>({
            clear: inputClear,
            blur: jest.fn<ReturnType<ComponentRef<typeof TextInput>['blur']>, Parameters<ComponentRef<typeof TextInput>['blur']>>(),
            focus: jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>(),
            isFocused: () => false,
            setSelection: jest.fn<ReturnType<ComponentRef<typeof TextInput>['setSelection']>, Parameters<ComponentRef<typeof TextInput>['setSelection']>>(),
            setNativeProps: inputSetNativeProps,
            preventFocusOnFirstResponderOnce: inputPreventFocusOnFirstResponderOnce,
        });
        mockMarkdownInput = input;
        const callback = jest.fn<void, [ComposerRef | null]>();
        const view = render(<NativeComposer ref={callback} />, {createNodeMock: () => mockMarkdownInput});
        const ref = {current: input};

        // When native selection/update/first-responder operations and clear use that ref.
        input.clear();
        preventFirstResponder(ref);
        updateNativeTextInputValue({composerRef: ref, shouldForceNativeValueUpdate: true, text: 'draft'});
        updateNativeTextInputValue({composerRef: ref, shouldForceNativeValueUpdate: false, text: 'ignored'});
        view.unmount();

        // Then the callback exposes the same object and detachment does not add a null notification.
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith(input);
        expect(inputClear).toHaveBeenCalledTimes(1);
        expect(inputPreventFocusOnFirstResponderOnce).toHaveBeenCalledTimes(1);
        expect(inputSetNativeProps).toHaveBeenCalledTimes(1);
        expect(inputSetNativeProps).toHaveBeenCalledWith({text: 'draft'});
    });

    it('keeps the landscape proxy focus suppression and object-ref behavior', () => {
        // Given native landscape mode suppresses programmatic focus through its existing proxy.
        const inputFocus = jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>();
        const inputClear = jest.fn<ReturnType<ComponentRef<typeof TextInput>['clear']>, Parameters<ComponentRef<typeof TextInput>['clear']>>();
        const input = createMock<ComponentRef<typeof TextInput>>({
            focus: inputFocus,
            clear: inputClear,
            isFocused: () => false,
        });
        mockMarkdownInput = input;
        jest.mocked(useIsInLandscapeMode).mockReturnValue(true);
        const callback = jest.fn<void, [ComposerRef | null]>();
        render(
            <NativeComposer
                ref={callback}
                autoFocus
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        const proxy = callback.mock.calls.at(0)?.[0];
        if (!proxy) {
            throw new Error('Expected landscape proxy');
        }

        // When consumers request focus and clear, and a separate object ref is supplied.
        proxy.focus();
        proxy.clear();
        const objectRef = React.createRef<ComposerRef>();
        render(<NativeComposer ref={objectRef} />, {createNodeMock: () => mockMarkdownInput});

        // Then only focus is suppressed and the original object-ref behavior remains intact.
        expect(proxy).not.toBe(input);
        expect(inputFocus).not.toHaveBeenCalled();
        expect(inputClear).toHaveBeenCalledTimes(1);
        expect(markdownProps().autoFocus).toBe(false);
        expect(objectRef.current).toBeNull();
    });

    it('focuses the existing composer when its initial loading gate opens', async () => {
        // Given the input mounted under the report's loading skeleton, so its mount-time autofocus was skipped.
        mockShouldUseNativeComposer = true;
        mockComposerText = 'Restored draft';
        const inputFocus = jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>();
        mockMarkdownInput = createMock<ComponentRef<typeof TextInput>>({focus: inputFocus, isFocused: () => false});
        const props = forwardingProps(React.createRef<ComposerWithSuggestionsRef>());
        const view = render(
            <ComposerWithSuggestions
                {...props}
                shouldSkipAutoFocus
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        expect(inputFocus).not.toHaveBeenCalled();

        // When the positioned messages appear, the existing input must focus without remounting or another navigation.
        view.rerender(
            <ComposerWithSuggestions
                {...props}
                shouldSkipAutoFocus={false}
            />,
        );

        // Then a restored draft can be edited as soon as the report is visible.
        await waitFor(() => expect(inputFocus).toHaveBeenCalledTimes(1));
    });

    it('keeps the outer commands tied to the current input and safely handles an absent input', () => {
        // Given the outer handle exposes only the commands its consumers use.
        mockShouldUseNativeComposer = true;
        const firstBlur = jest.fn<ReturnType<ComponentRef<typeof TextInput>['blur']>, Parameters<ComponentRef<typeof TextInput>['blur']>>();
        const firstFocus = jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>();
        const firstSetSelection = jest.fn<ReturnType<ComponentRef<typeof TextInput>['setSelection']>, Parameters<ComponentRef<typeof TextInput>['setSelection']>>();
        const firstIsFocused = jest.fn<ReturnType<ComponentRef<typeof TextInput>['isFocused']>, Parameters<ComponentRef<typeof TextInput>['isFocused']>>(() => false);
        const first = createMock<ComponentRef<typeof TextInput>>({blur: firstBlur, focus: firstFocus, isFocused: firstIsFocused, setSelection: firstSetSelection});
        const secondBlur = jest.fn<ReturnType<ComponentRef<typeof TextInput>['blur']>, Parameters<ComponentRef<typeof TextInput>['blur']>>();
        const second = createMock<ComponentRef<typeof TextInput>>({blur: secondBlur, isFocused: () => false});
        mockMarkdownInput = first;
        const ref = React.createRef<ComposerWithSuggestionsRef>();
        const props = forwardingProps(ref);
        const view = render(<ComposerWithSuggestions {...props} />, {createNodeMock: () => mockMarkdownInput});
        const handle = ref.current;
        if (!handle) {
            throw new Error('Expected forwarding interface');
        }
        expect(Object.keys(handle)).toEqual(['focus', 'replaceSelectionWithText', 'getCurrentText', 'clearWorklet', 'resetHeight', 'blur', 'isFocused']);
        handle.focus(false, {start: 2, end: 4});
        handle.blur();
        expect(firstFocus).toHaveBeenCalledTimes(1);
        expect(firstSetSelection).toHaveBeenCalledWith(2, 4);
        expect(firstBlur).toHaveBeenCalledTimes(1);
        firstIsFocused.mockReturnValue(true);
        expect(handle.isFocused()).toBe(true);
        expect(ReportActionComposeFocusManager.composerRef.current).toBe(first);

        // When the input remounts, the retained handle uses the replacement input.
        mockMarkdownInput = second;
        view.rerender(
            <ComposerWithSuggestions
                {...props}
                inputPlaceholder="replacement"
            />,
        );
        handle.blur();

        // Then commands observe the current input and missing inputs are safe.
        expect(ReportActionComposeFocusManager.composerRef.current).toBe(second);
        expect(secondBlur).toHaveBeenCalledTimes(1);
        expect(firstBlur).toHaveBeenCalledTimes(1);
        expect(handle.isFocused()).toBe(false);
        mockShouldMountComposer = false;
        view.unmount();
        const absentRef = React.createRef<ComposerWithSuggestionsRef>();
        render(<ComposerWithSuggestions {...forwardingProps(absentRef)} />);
        const absent = absentRef.current;
        if (!absent) {
            throw new Error('Expected absent-input forwarding interface');
        }
        expect(() => absent.blur()).not.toThrow();
        expect(absent.isFocused()).toBe(false);
        expect(() => absent.focus()).not.toThrow();
        expect(Object.keys(absent)).toEqual(Object.keys(handle));
    });

    it('preserves native clear values and MIME-derived attachment filenames', async () => {
        // Given clipboard files without extensions rely on their MIME type, while plain text is ignored.
        mockMarkdownInput = createMock<ComponentRef<typeof TextInput>>({isFocused: () => false});
        const onClear = jest.fn<ReturnType<NonNullable<ComposerProps['onClear']>>, Parameters<NonNullable<ComposerProps['onClear']>>>();
        const onPasteFile = jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>();
        render(
            <NativeComposer
                onClear={onClear}
                onPasteFile={onPasteFile}
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        const props = markdownProps();
        const paste = props.onPaste;
        const clear = props.onClear;
        if (!paste || !clear) {
            throw new Error('Expected native clear and paste callbacks');
        }

        // When native notifications pass through Composer without a ref wrapper.
        await act(async () => {
            clear(createMock<Parameters<typeof clear>[0]>({nativeEvent: {text: 'draft'}}));
            paste(createMock<Parameters<typeof paste>[0]>({nativeEvent: {items: [{type: 'text/plain', data: 'hello'}]}}));
            paste(createMock<Parameters<typeof paste>[0]>({nativeEvent: {items: [{type: 'image/png', data: 'file:///photo'}]}}));
        });

        // Then text absence is not coerced and the attachment keeps its MIME-derived extension, observed size and image dimensions.
        await waitFor(() => expect(onPasteFile).toHaveBeenCalledTimes(1));
        expect(onClear).toHaveBeenCalledWith('draft');
        expect(onPasteFile).toHaveBeenCalledWith({uri: 'file:///photo', name: 'photo.png', type: 'image/png', size: 7, width: 640, height: 480});
    });

    it('uploads a copied HTML document as a file', async () => {
        // Given Android reports a copied HTML document as a content URI, because native converts only inline HTML and never sends it here
        const onPasteFile = jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>();
        const paste = renderNativeComposerForPaste(onPasteFile);

        // When that document is pasted
        await act(async () => {
            paste(createMock<Parameters<typeof paste>[0]>({nativeEvent: {items: [{type: 'text/html', data: 'content://docs/page'}]}}));
        });

        // Then it still reaches the attachment flow, which is its only upload path
        await waitFor(() => expect(onPasteFile).toHaveBeenCalledTimes(1));
        expect(onPasteFile).toHaveBeenCalledWith(expect.objectContaining({uri: 'content://docs/page', type: 'text/html', name: 'page.html'}));
    });

    it('names a pasted room mention from the derived report names', async () => {
        // Given a room whose name is known only through the report attributes, which Search snapshots never replace
        const roomReportID = '42';
        mockReportAttributes = createMock<ReportAttributesDerivedValue>({reports: {[roomReportID]: {reportName: '#admins'}}, locale: null});
        renderNativeComposerForPaste(jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>());
        const transform = markdownProps().transformPastedHTML;
        if (!transform) {
            throw new Error('Expected native HTML paste callback');
        }

        // When copied HTML that mentions that room is pasted
        const markdown = await transform('Ask <mention-report reportID="42"/> for an update', 'Ask for an update');

        // Then the draft keeps the room name, because a missing name would paste as #Hidden
        expect(markdown).toBe('Ask #admins for an update');
    });

    it('passes a pasted image on without dimensions when they cannot be read', async () => {
        // Given a pasted image whose dimensions can't be read.
        mockGetImageSize.mockRejectedValueOnce(new Error('Unreadable image'));
        const onPasteFile = jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>();
        const paste = renderNativeComposerForPaste(onPasteFile);

        // When the image is pasted.
        await act(async () => {
            paste(createMock<Parameters<typeof paste>[0]>({nativeEvent: {items: [{type: 'image/png', data: 'file:///photo'}]}}));
        });

        // Then the attachment is still passed on, only without dimensions.
        await waitFor(() => expect(onPasteFile).toHaveBeenCalledTimes(1));
        expect(onPasteFile).toHaveBeenCalledWith({uri: 'file:///photo', name: 'photo.png', type: 'image/png', size: 7});
    });

    it('applies the platform orientation rule to the dimensions of a pasted photo', async () => {
        // Given a pasted photo that the image size library reports as rotated by 90 degrees.
        mockGetImageSize.mockResolvedValueOnce({width: 640, height: 480, rotation: 90});
        const onPasteFile = jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>();
        const paste = renderNativeComposerForPaste(onPasteFile);

        // When the photo is pasted.
        await act(async () => {
            paste(createMock<Parameters<typeof paste>[0]>({nativeEvent: {items: [{type: 'image/jpeg', data: 'file:///photo.jpg'}]}}));
        });

        // Then its dimensions describe the image as displayed.
        await waitFor(() => expect(onPasteFile).toHaveBeenCalledTimes(1));
        expect(onPasteFile).toHaveBeenCalledWith({uri: 'file:///photo.jpg', name: 'photo.jpg', type: 'image/jpeg', size: 7, width: 480, height: 640});
    });

    it.each([
        {browser: CONST.BROWSER.CHROME, isComposing: true, keyCode: 13, mobile: false, calls: 0},
        {browser: CONST.BROWSER.SAFARI, isComposing: false, keyCode: 229, mobile: false, calls: 0},
        {browser: CONST.BROWSER.CHROME, isComposing: true, keyCode: 13, mobile: true, calls: 1},
        {browser: CONST.BROWSER.CHROME, isComposing: false, keyCode: 13, mobile: false, calls: 1},
    ])('preserves nativeEvent IME handling for $browser/$keyCode/mobile=$mobile', ({browser, isComposing, keyCode, mobile, calls}) => {
        // Given the input owns a real native KeyboardEvent in its React Native notification.
        webMarkdownInput('text');
        jest.mocked(getBrowser).mockReturnValue(browser);
        jest.mocked(isMobileChrome).mockReturnValue(mobile);
        const onKeyPress = jest.fn<ReturnType<NonNullable<ComposerProps['onKeyPress']>>, Parameters<NonNullable<ComposerProps['onKeyPress']>>>();
        render(<WebComposer onKeyPress={onKeyPress} />, {createNodeMock: () => mockMarkdownInput});
        const event = Object.assign(createMock<TextInputKeyPressEvent>({}), {nativeEvent: new KeyboardEvent('keydown', {key: 'Enter', isComposing, keyCode})});

        // When Enter is delivered through the actual web Composer handler and unchanged IME helper.
        act(() => markdownProps().onKeyPress?.(event));

        // Then IME confirmation is suppressed except for the helper's mobile Chrome behavior.
        expect(onKeyPress).toHaveBeenCalledTimes(calls);
        if (calls) {
            expect(onKeyPress).toHaveBeenCalledWith(event);
        }
    });

    it('seeds the ArrowUp edit draft with the names of the mentioned user and room', async () => {
        // Given the last editable message mentions a user and a room, and both exist in Onyx, because ArrowUp converts that message back to markdown
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}42`, {reportID: '42', reportName: '#admins'});
        const aliceAccountID = 123;
        mockPersonalDetailsList = {[aliceAccountID]: {accountID: aliceAccountID, login: 'alice@example.com'}};
        await waitForBatchedUpdates();
        mockLastEditableAction = createMock<ReportAction>({
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: `hi <mention-user accountID="${aliceAccountID}"/> see <mention-report reportID="42"/>`, text: ''}],
        });
        webMarkdownInput('');
        render(<ComposerWithSuggestions {...forwardingProps(React.createRef<ComposerWithSuggestionsRef>())} />, {createNodeMock: () => mockMarkdownInput});
        await waitForBatchedUpdates();
        const preventDefault = jest.fn<void, []>();
        const event = Object.assign(createMock<TextInputKeyPressEvent>({nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey}}), {
            key: CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey,
            preventDefault,
        });

        // When ArrowUp is pressed in the empty composer, because ArrowUp only opens the last message for editing when the composer is empty
        act(() => markdownProps().onKeyPress?.(event));

        // Then the default is prevented right away and the draft is saved with both names, which only resolve when the composer passes the name maps
        expect(preventDefault).toHaveBeenCalled();
        await waitFor(() => expect(saveReportActionDraft).toHaveBeenCalledWith('1', mockLastEditableAction, undefined, 'hi @alice@example.com see #admins', false));
    });

    it('retains paste ownership for another input and accepts attachments from the composer itself', () => {
        // Given the active composer and another real input share the document paste listener.
        const input = webMarkdownInput('text');
        input.focus();
        const onPasteFile = jest.fn<ReturnType<NonNullable<ComposerProps['onPasteFile']>>, Parameters<NonNullable<ComposerProps['onPasteFile']>>>();
        render(
            <WebComposer
                checkComposerVisibility={() => true}
                onPasteFile={onPasteFile}
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        const other = document.createElement('textarea');
        document.body.appendChild(other);
        const file = new File(['photo'], 'photo.png', {type: 'image/png'});
        const otherEvent = new Event('paste', {bubbles: true, cancelable: true});
        Object.defineProperty(otherEvent, 'clipboardData', {value: {files: [file], types: [], getData: () => ''}});
        const ownEvent = new Event('paste', {bubbles: true, cancelable: true});
        Object.defineProperty(ownEvent, 'clipboardData', {value: {files: [file], types: [], getData: () => ''}});

        // When the paste target belongs first to the other input and then to the raw markdown div.
        act(() => other.dispatchEvent(otherEvent));
        expect(onPasteFile).not.toHaveBeenCalled();
        expect(otherEvent.defaultPrevented).toBe(false);
        act(() => input.dispatchEvent(ownEvent));

        // Then ownership preserves other input paste while handling the composer's attachment once.
        expect(ownEvent.defaultPrevented).toBe(true);
        expect(onPasteFile).toHaveBeenCalledWith([file]);
    });

    it('does not render the web composer again when a report changes', () => {
        // Given a web composer that has rendered
        webMarkdownInput();
        render(<WebComposer checkComposerVisibility={() => true} />, {createNodeMock: () => mockMarkdownInput});
        const composerRenderCount = jest.mocked(useMarkdownStyle).mock.calls.length;

        // When a report changes, which happens on most server responses and has nothing to do with the draft
        act(() => setMockOnyxValue(ONYXKEYS.COLLECTION.REPORT, {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', reportName: '#general'}}));

        // Then the composer does not render again, because only a paste reads the reports, and the paste handling renders as its own child
        expect(jest.mocked(useMarkdownStyle).mock.calls.length).toBe(composerRenderCount);
    });

    it('does not render the web composer again when personal details change', () => {
        // Given a web composer that has rendered
        webMarkdownInput();
        render(<WebComposer checkComposerVisibility={() => true} />, {createNodeMock: () => mockMarkdownInput});
        const composerRenderCount = jest.mocked(useMarkdownStyle).mock.calls.length;

        // When someone's personal details change, which happens whenever any user in the account updates a profile
        const aliceAccountID = 2;
        act(() => setMockPersonalDetailsList({[aliceAccountID]: {accountID: aliceAccountID, login: 'alice@example.com', displayName: 'Alice'}}));

        // Then the composer does not render again, because only a paste reads the personal details, and the paste handling renders as its own child
        expect(jest.mocked(useMarkdownStyle).mock.calls.length).toBe(composerRenderCount);
    });

    it('names a room mention pasted into the web composer from the reports at the time of the paste', async () => {
        // Given a focused web composer, and a room that only reaches Onyx after the composer rendered.
        // jsdom has no range geometry, which the paste reads to scroll the caret into view.
        const rangeGeometryDescriptor = Object.getOwnPropertyDescriptor(Range.prototype, 'getBoundingClientRect');
        Object.defineProperty(Range.prototype, 'getBoundingClientRect', {configurable: true, value: () => createMock<DOMRect>({left: 0, top: 0})});
        try {
            const input = webMarkdownInput();
            input.focus();
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(document.createRange());
            selection?.getRangeAt(0).selectNodeContents(input);
            render(<WebComposer checkComposerVisibility={() => true} />, {createNodeMock: () => mockMarkdownInput});
            act(() => setMockOnyxValue(ONYXKEYS.COLLECTION.REPORT, {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', reportName: '#general'}}));
            const event = new Event('paste', {bubbles: true, cancelable: true});
            Object.defineProperty(event, 'clipboardData', {
                value: {files: [], types: ['text/html'], getData: (type: string) => (type === 'text/html' ? 'Hey <mention-report reportID="1"/> team' : '')},
            });

            // When copied HTML that mentions that room is pasted into the composer
            act(() => input.dispatchEvent(event));
            await act(
                () =>
                    new Promise<void>((resolve) => {
                        requestAnimationFrame(() => resolve());
                    }),
            );

            // Then the mention lands as the room name, because a missing room would paste as #Hidden
            expect(input.textContent).toBe('Hey #general team');
        } finally {
            // Restore the range geometry even when the check fails, so later tests see jsdom's own Range
            if (rangeGeometryDescriptor) {
                Object.defineProperty(Range.prototype, 'getBoundingClientRect', rangeGeometryDescriptor);
            } else {
                Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
            }
        }
    });

    it('retains caret coordinates on real selection notifications', () => {
        // Given layout belongs to the raw markdown div and the current browser range.
        const input = webMarkdownInput('text');
        input.textContent = 'text';
        input.scrollTop = 8;
        const range = document.createRange();
        range.selectNodeContents(input);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        const rectsDescriptor = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
        Object.defineProperty(Range.prototype, 'getClientRects', {
            configurable: true,
            value: () => {
                const rects = createMock<DOMRectList>({length: 1});
                Object.defineProperty(rects, 0, {value: createMock<DOMRect>({left: 20, top: 40, height: 10}), enumerable: true, configurable: true, writable: true});
                return rects;
            },
        });
        jest.spyOn(input, 'getBoundingClientRect').mockReturnValue(createMock<DOMRect>({left: 5, top: 10}));
        const changed = jest.fn<ReturnType<NonNullable<ComposerProps['onSelectionChange']>>, Parameters<NonNullable<ComposerProps['onSelectionChange']>>>();
        render(
            <WebComposer
                shouldCalculateCaretPosition
                onSelectionChange={changed}
            />,
            {createNodeMock: () => mockMarkdownInput},
        );
        const event = createMock<TextInputSelectionChangeEvent>({nativeEvent: {selection: {start: 1, end: 2}}});

        // When the actual Composer adds relative caret geometry to a real notification.
        act(() => markdownProps().onSelectionChange?.(event));

        // Then selection indices and geometry both reach consumers.
        expect(changed).toHaveBeenCalledWith(expect.objectContaining({nativeEvent: {selection: {start: 1, end: 2, positionX: 15 - CONST.SPACE_CHARACTER_WIDTH, positionY: 33}}}));
        if (rectsDescriptor) {
            Object.defineProperty(Range.prototype, 'getClientRects', rectsDescriptor);
        } else {
            Reflect.deleteProperty(Range.prototype, 'getClientRects');
        }
    });

    it('clears the current animated web handle after replacement and retains native dispatch', () => {
        // Given Reanimated stores the actual public Composer object in its current field.
        const first = webMarkdownInput('first');
        const ref = React.createRef<ComposerWithSuggestionsRef>();
        const props = forwardingProps(ref);
        const view = render(<ComposerWithSuggestions {...props} />, {createNodeMock: () => mockMarkdownInput});
        const retainedHandle = ref.current;
        if (!retainedHandle) {
            throw new Error('Expected retained forwarding interface');
        }
        const firstHandle = ReportActionComposeFocusManager.composerRef.current;
        expect(firstHandle).toBe(ReportActionComposeFocusManager.composerRef.current);
        expect(firstHandle).not.toBeNull();
        const second = webMarkdownInput('second');

        // When the real child is reattached before the existing clearWorklet executes.
        view.rerender(
            <ComposerWithSuggestions
                {...props}
                inputPlaceholder="replacement"
            />,
        );
        const handle = ref.current;
        if (!handle) {
            throw new Error('Expected forwarding interface');
        }
        const focus = jest.spyOn(second, 'focus');
        act(() => retainedHandle.focus());
        expect(focus).toHaveBeenCalledTimes(1);
        act(() => handle.clearWorklet());
        const {result} = renderHook(() => jest.requireActual<typeof UseAnimatedRefModule>('react-native-reanimated/src/hook/useAnimatedRef.ts').useAnimatedRef<ComposerRef>());
        act(() => result.current(ReportActionComposeFocusManager.composerRef.current));
        clearNativeInput(result.current);

        // Then current-ref clearing uses the replacement and native clearing still dispatches the same ref.
        expect(first.clear).not.toHaveBeenCalled();
        expect(second.clear).toHaveBeenCalledTimes(1);
        expect(ReportActionComposeFocusManager.composerRef.current).not.toBe(firstHandle);
        expect(dispatchCommand).toHaveBeenCalledWith(result.current, 'clear');
        expect(mockResetScroll).toHaveBeenCalledTimes(1);
        result.current.current = null;
        expect(() => clearWebInput(result.current)).not.toThrow();
    });
});

const hiddenModal = {} satisfies Modal;

describe('composerFocusKeepFocusOn actual focus commands', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(Onyx, 'set').mockResolvedValue();
        jest.spyOn(ReportActionComposeFocusManager, 'isFocused').mockReturnValue(false);
        // The focused branch intentionally saves null without an immediate invocation when Onyx is already focused.
        composerFocusKeepFocusOn(null, true, hiddenModal, true);
    });
    afterEach(() => jest.restoreAllMocks());

    it('updates Onyx before immediate focus and safely skips a missing ref', () => {
        // Given the helper consumes only a focus command, not a DOM element.
        const ref = {focus: jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>()} satisfies NonNullable<
            Parameters<typeof composerFocusKeepFocusOn>[0]
        >;

        // When initial focus executes and a missing ref reaches the same immediate branch.
        composerFocusKeepFocusOn(ref, true, hiddenModal, false);
        expect(() => composerFocusKeepFocusOn(null, true, hiddenModal, false)).not.toThrow();

        // Then both calls update Onyx first, while only the real command object focuses.
        expect(Onyx.set).toHaveBeenNthCalledWith(1, ONYXKEYS.INPUT_FOCUSED, true);
        expect(Onyx.set).toHaveBeenNthCalledWith(2, ONYXKEYS.INPUT_FOCUSED, true);
        expect(ref.focus).toHaveBeenCalledTimes(1);
        const earlierCallOrder3 = jest.mocked(Onyx.set).mock.invocationCallOrder.at(0);
        const laterCallOrder3 = ref.focus.mock.invocationCallOrder.at(0);
        if (earlierCallOrder3 === undefined || laterCallOrder3 === undefined) {
            throw new Error('Expected both invocation order values');
        }
        expect(earlierCallOrder3).toBeLessThan(laterCallOrder3);
    });

    it('defers focus against the latest saved command object and respects modal/manager gates', () => {
        // Given a saved composer loses focus while all modals are hidden.
        const first = {focus: jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>()};
        const second = {focus: jest.fn<ReturnType<ComponentRef<typeof TextInput>['focus']>, Parameters<ComponentRef<typeof TextInput>['focus']>>()};
        composerFocusKeepFocusOn(first, true, hiddenModal, true);
        composerFocusKeepFocusOn(null, false, {isVisible: true}, false);
        composerFocusKeepFocusOn(null, false, {willAlertModalBecomeVisible: true}, false);
        expect(TransitionTracker.runAfterTransitions).not.toHaveBeenCalled();

        // When restoration is queued and another composer replaces the saved ref before transitions finish.
        composerFocusKeepFocusOn(null, false, hiddenModal, false);
        composerFocusKeepFocusOn(second, true, hiddenModal, true);
        const deferred = jest.mocked(TransitionTracker.runAfterTransitions).mock.calls.at(0)?.[0];
        if (!deferred?.callback) {
            throw new Error('Expected deferred focus');
        }
        deferred.callback();

        // Then the latest object focuses. An already focused manager clears the saved object and prevents later restoration.
        expect(first.focus).not.toHaveBeenCalled();
        expect(second.focus).toHaveBeenCalledTimes(1);
        jest.mocked(ReportActionComposeFocusManager.isFocused).mockReturnValue(true);
        composerFocusKeepFocusOn(null, false, hiddenModal, false);
        jest.mocked(ReportActionComposeFocusManager.isFocused).mockReturnValue(false);
        composerFocusKeepFocusOn(null, false, hiddenModal, false);
        expect(TransitionTracker.runAfterTransitions).toHaveBeenCalledTimes(1);
    });
});

describe('Switching to a preexisting report', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockShouldMountComposer = true;
        mockShouldUseNativeComposer = false;
    });

    it('lets only the focused composer save when another pane shows the same report', () => {
        // Given an unfocused composer with text while Help and the main pane both show the optimistic report
        const callback = jest.fn();
        webMarkdownInput();
        render(<ComposerWithSuggestions {...forwardingProps(React.createRef<ComposerWithSuggestionsRef>())} />, {createNodeMock: () => mockMarkdownInput});
        act(() => markdownProps().onChangeText?.('Older text'));

        // When the server says the report already exists under another ID
        act(() => {
            DeviceEventEmitter.emit('switchToPreExistingReport_1', {preexistingReportID: '2', reportToCopyDraftTo: '2', isSharedWithOtherComposer: true, callback});
        });

        // Then it skips saving, because its text can be older than the focused composer's
        expect(saveReportDraftComment).not.toHaveBeenCalled();
        expect(callback).toHaveBeenCalled();
    });

    it('saves the focused composer even when it is empty, so a cleared draft stays cleared', () => {
        // Given the focused, empty composer while Help and the main pane both show the optimistic report
        const callback = jest.fn();
        const input = webMarkdownInput();
        render(<ComposerWithSuggestions {...forwardingProps(React.createRef<ComposerWithSuggestionsRef>())} />, {createNodeMock: () => mockMarkdownInput});
        input.focus();

        // When the server says the report already exists under another ID
        act(() => {
            DeviceEventEmitter.emit('switchToPreExistingReport_1', {preexistingReportID: '2', reportToCopyDraftTo: '2', isSharedWithOtherComposer: true, callback});
        });

        // Then it saves its text over the copied draft
        expect(saveReportDraftComment).toHaveBeenCalledWith('2', '', callback);
    });
});
