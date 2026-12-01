import {act, renderHook} from '@testing-library/react-native';

import type {DiscardChangesConfirmation} from '@hooks/useDiscardChangesConfirmation/types';
import type UseDiscardChangesConfirmationOptions from '@hooks/useDiscardChangesConfirmation/types';

import type {HardwareBackPressEvent} from '@src/types/utils/ReactNativeCompat';

import {BackHandler} from 'react-native';

type MockNavigationAction = {type: string; source?: string; target?: string};

type MockBeforeRemoveEvent = {data: {action: MockNavigationAction}};

const mockHardwareBackPressEvent: HardwareBackPressEvent = {type: 'hardwareBackPress', timeStamp: 0};

let mockPreventRemoveFlag: boolean | undefined;
let mockPreventRemoveCallback: ((e: MockBeforeRemoveEvent) => void) | undefined;
let mockIsFocused = true;
jest.mock('@react-navigation/native', () => ({
    usePreventRemove: (flag: boolean, callback: (e: MockBeforeRemoveEvent) => void) => {
        mockPreventRemoveFlag = flag;
        mockPreventRemoveCallback = callback;
    },
    useIsFocused: () => mockIsFocused,
    // The hook reads `route.name` to key its tab-switch guard
    useRoute: () => ({name: 'test-route'}),
    // Focus effects behave like plain effects in these tests — the screen is always focused
    useFocusEffect: (callback: () => undefined | (() => void)) => {
        jest.requireActual<{useEffect: (effect: () => undefined | (() => void), deps: unknown[]) => void}>('react').useEffect(callback, [callback]);
    },
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@components/Modal/Global/ModalContext', () => ({
    ModalActions: {CONFIRM: 'CONFIRM', CLOSE: 'CLOSE', DISMISS: 'DISMISS'},
}));

jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {warn: jest.fn()},
}));

const mockNavigationDispatch = jest.fn();
const mockNavigationGoBack = jest.fn();
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        get current() {
            return {dispatch: mockNavigationDispatch, goBack: mockNavigationGoBack};
        },
        isReady: () => true,
        getRootState: () => ({key: 'root', routes: [{key: 'rhp-route'}]}),
    },
}));

type DiscardHookModule = {default: (options: UseDiscardChangesConfirmationOptions) => DiscardChangesConfirmation};

const useDiscardChangesConfirmation = jest.requireActual<DiscardHookModule>('@hooks/useDiscardChangesConfirmation/index.native.ts').default;

describe('useDiscardChangesConfirmation (native)', () => {
    let backHandlerSpy: jest.SpyInstance;
    let hardwareBackCallback: ((event: HardwareBackPressEvent) => boolean | null | undefined) | undefined;
    const removeSubscription = jest.fn();
    let resolveModal: ((result: {action: string}) => void) | undefined;

    const renderDiscardHook = (getHasUnsavedChanges: () => boolean, shouldCloseRHPOnDiscard?: boolean) =>
        renderHook(() => useDiscardChangesConfirmation({getHasUnsavedChanges, shouldCloseRHPOnDiscard}));

    const pressHardwareBack = (): boolean | null | undefined => {
        let consumed: boolean | null | undefined;
        act(() => {
            consumed = hardwareBackCallback?.(mockHardwareBackPressEvent);
        });
        return consumed;
    };

    const resolveModalWith = async (action: string) => {
        await act(async () => {
            resolveModal?.({action});
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
        });
    };

    // Mirrors how the step screens compute dirtiness: the current value against the committed baseline
    const renderValueDrivenHook = (baseline: string) =>
        renderHook(({typed}: {typed: string}) => useDiscardChangesConfirmation({getHasUnsavedChanges: () => typed !== baseline}), {initialProps: {typed: baseline}});

    beforeEach(() => {
        jest.clearAllMocks();
        mockPreventRemoveFlag = undefined;
        mockPreventRemoveCallback = undefined;
        mockIsFocused = true;
        hardwareBackCallback = undefined;
        resolveModal = undefined;
        backHandlerSpy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
            hardwareBackCallback = handler;
            return {remove: removeSubscription};
        });
        mockShowConfirmModal.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveModal = resolve;
                }),
        );
    });

    afterEach(() => {
        backHandlerSpy.mockRestore();
    });

    it.each(['CLOSE', 'DISMISS'])('releases navigation guards on %s without treating session teardown as user cancellation', async (action) => {
        // Given an unsaved-changes prompt with a caller-owned cancellation callback.
        const onCancel = jest.fn();
        const onVisibilityChange = jest.fn();
        renderHook(() => useDiscardChangesConfirmation({getHasUnsavedChanges: () => true, onCancel, onVisibilityChange}));
        pressHardwareBack();

        // When the prompt is closed by the user or dismissed by a session change.
        await resolveModalWith(action);

        // Then local state is released, but only user cancellation invokes the account-scoped callback.
        expect(onVisibilityChange).toHaveBeenLastCalledWith(false);
        expect(onCancel).toHaveBeenCalledTimes(action === 'CLOSE' ? 1 : 0);
        expect(mockNavigationGoBack).not.toHaveBeenCalled();
        pressHardwareBack();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
    });

    describe('hardware back (tab-switch case: no removal, usePreventRemove blind)', () => {
        it('consumes the back press and shows the modal when the form is dirty', () => {
            renderDiscardHook(() => true);

            expect(pressHardwareBack()).toBe(true);
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(mockNavigationGoBack).not.toHaveBeenCalled();
        });

        it('lets the back press through when the form is clean', () => {
            renderDiscardHook(() => false);

            expect(pressHardwareBack()).toBe(false);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('lets the back press through after suppressDiscardPrompt, and prompts again once the save ends', () => {
            const {result} = renderDiscardHook(() => true);

            act(() => result.current.suppressDiscardPrompt());
            expect(pressHardwareBack()).toBe(false);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();

            act(() => result.current.suppressDiscardPrompt(false));
            expect(pressHardwareBack()).toBe(true);
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        });

        it('lets the back press through when the screen is not focused, even with a dirty form', () => {
            mockIsFocused = false;
            renderDiscardHook(() => true);

            expect(pressHardwareBack()).toBe(false);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('swallows back presses while the modal is open without stacking a second modal', () => {
            renderDiscardHook(() => true);

            pressHardwareBack();

            expect(pressHardwareBack()).toBe(true);
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        });

        it('replays the back with goBack on confirm and keeps prevention armed', async () => {
            renderDiscardHook(() => true);

            pressHardwareBack();
            await resolveModalWith('CONFIRM');

            expect(mockNavigationGoBack).toHaveBeenCalledTimes(1);
            expect(mockNavigationDispatch).not.toHaveBeenCalled();
            expect(mockPreventRemoveFlag).toBe(true);
        });

        it('leaves prevention off on a clean screen', () => {
            renderValueDrivenHook('');

            expect(mockPreventRemoveFlag).toBe(false);
        });

        it('leaves prevention off on a prefilled screen still matching its baseline', () => {
            renderValueDrivenHook('42');

            expect(mockPreventRemoveFlag).toBe(false);
        });

        it('arms prevention as soon as the value differs from the baseline', () => {
            const {rerender} = renderValueDrivenHook('');

            rerender({typed: '5'});

            expect(mockPreventRemoveFlag).toBe(true);
        });

        it('relaxes prevention as soon as the value is reverted to the baseline', () => {
            const {rerender} = renderValueDrivenHook('42');

            rerender({typed: '4'});
            expect(mockPreventRemoveFlag).toBe(true);

            // No timer to flush: a swipe started right after the revert must not be swallowed
            rerender({typed: '42'});
            expect(mockPreventRemoveFlag).toBe(false);
        });

        it('re-dispatches a beforeRemove fired during the goBack replay instead of re-prompting', async () => {
            renderDiscardHook(() => true);

            pressHardwareBack();

            // On the initial tab the replayed goBack pops the screen, which fires beforeRemove synchronously
            mockNavigationGoBack.mockImplementationOnce(() => {
                mockPreventRemoveCallback?.({data: {action: {type: 'POP'}}});
            });

            await resolveModalWith('CONFIRM');

            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'POP'});
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        });

        it('stays put on cancel and prompts again on the next back press', async () => {
            const onCancel = jest.fn();
            renderHook(() => useDiscardChangesConfirmation({getHasUnsavedChanges: () => true, onCancel}));

            pressHardwareBack();
            await resolveModalWith('CLOSE');

            expect(onCancel).toHaveBeenCalledTimes(1);
            expect(mockNavigationGoBack).not.toHaveBeenCalled();
            expect(mockNavigationDispatch).not.toHaveBeenCalled();

            expect(pressHardwareBack()).toBe(true);
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
        });

        it('removes the hardware back subscription on unmount', () => {
            const {unmount} = renderDiscardHook(() => true);

            unmount();

            expect(removeSubscription).toHaveBeenCalled();
        });
    });

    describe('usePreventRemove (removal case: header back, in-app pop)', () => {
        const invokeBeforeRemove = (type: string, action: Omit<MockNavigationAction, 'type'> = {}) => {
            act(() => {
                mockPreventRemoveCallback?.({data: {action: {type, ...action}}});
            });
        };

        it('shows the modal and dispatches the blocked action on confirm', async () => {
            renderDiscardHook(() => true);

            invokeBeforeRemove('POP');
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

            await resolveModalWith('CONFIRM');

            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'POP'});
            expect(mockNavigationGoBack).not.toHaveBeenCalled();
        });

        it('allows and replays the action immediately when the form is clean', () => {
            renderDiscardHook(() => false);

            invokeBeforeRemove('POP');

            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'POP'});
        });

        it('ignores beforeRemove while the modal is already open', () => {
            renderDiscardHook(() => true);

            pressHardwareBack();
            invokeBeforeRemove('POP');

            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        });

        it('clears the blocked action on cancel so a later hardware-back confirm uses goBack', async () => {
            renderDiscardHook(() => true);

            invokeBeforeRemove('POP');
            await resolveModalWith('CLOSE');

            pressHardwareBack();
            await resolveModalWith('CONFIRM');

            expect(mockNavigationDispatch).not.toHaveBeenCalled();
            expect(mockNavigationGoBack).toHaveBeenCalledTimes(1);
        });

        it('replays a click outside the RHP at the root navigator on Discard, so the whole RHP closes', async () => {
            // Given a dirty create expense step stacked in the RHP, which closes the whole RHP on Discard
            renderDiscardHook(() => true, true);

            // When the user clicks outside the RHP, which sends a GO_BACK without a target from the root-level RHP route, and picks Discard
            invokeBeforeRemove('GO_BACK', {source: 'rhp-route'});
            await resolveModalWith('CONFIRM');

            // Then the replay targets the root, which closes the whole RHP instead of only the top screen
            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'GO_BACK', source: 'rhp-route', target: 'root'});
        });

        it('replays a click outside the RHP unchanged on Discard by default, so only the screen closes', async () => {
            // Given a dirty screen stacked in the RHP outside the create expense flow, such as the agent avatar page
            renderDiscardHook(() => true);

            // When the user clicks outside the RHP and picks Discard
            invokeBeforeRemove('GO_BACK', {source: 'rhp-route'});
            await resolveModalWith('CONFIRM');

            // Then it is sent again as it was, so the user goes back to the previous page as before
            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'GO_BACK', source: 'rhp-route'});
        });

        it('lets a click outside the RHP close the whole RHP while the prompt is suppressed', () => {
            // Given a dirty create expense step, so prevention stays armed, whose prompt is suppressed during a save
            const {result} = renderDiscardHook(() => true, true);
            act(() => result.current.suppressDiscardPrompt());

            // When the user clicks outside the RHP
            invokeBeforeRemove('GO_BACK', {source: 'rhp-route'});

            // Then the close goes through at the root, so the whole RHP closes instead of only the top screen
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(mockNavigationDispatch).toHaveBeenCalledWith({type: 'GO_BACK', source: 'rhp-route', target: 'root'});
        });
    });
});
