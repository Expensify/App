import {render, screen} from '@testing-library/react-native';

import type BaseModalComponent from '@components/Modal/BaseModal';
import type ModalContextType from '@components/Modal/ModalContext';
import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';

import type UseResponsiveLayout from '@hooks/useResponsiveLayout';

import type ComposerFocusManagerType from '@libs/ComposerFocusManager';
import type * as DomUtils from '@libs/DomUtils';
import type * as HadTabNavigation from '@libs/hadTabNavigation';
import {isFocusRingSuppressed} from '@libs/suppressFocusRing';

import type * as ModalActions from '@userActions/Modal';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/DomUtils', () => jest.requireActual<typeof DomUtils>('../../src/libs/DomUtils/index.ts'));

describe('BaseModal', () => {
    afterEach(() => {
        jest.dontMock('@components/Pressable/PressableWithoutFeedback');
        jest.dontMock('@libs/hadTabNavigation');
        jest.dontMock('@hooks/useResponsiveLayout');
        jest.resetModules();
    });

    it('passes a non-null initialFocus for a bottom-docked modal when the dismiss-button ref is unmounted', () => {
        // focus-trap throws when `initialFocus` resolves to `null` (vs `false`/`undefined`). For a bottom-docked
        // modal, the dismiss-button ref can be `null` by the time focus-trap reads it (the read is deferred), so
        // the getter must coerce that `null` to `false`. The ReanimatedModal mock is scoped to this test (via
        // jest.doMock) so it doesn't leak into other BaseModal cases.
        let captured: ReanimatedModalProps | undefined;
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                captured = props;
                return null;
            },
        })); // Scope the dependency mock to this test.
        const BaseModal = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal').default;

        render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
                onClose={jest.fn()}
            >
                {null}
            </BaseModal>,
        );

        const initialFocus = captured?.initialFocus;
        expect(typeof initialFocus).toBe('function');
        if (typeof initialFocus !== 'function') {
            throw new Error('Expected the bottom-docked modal to provide an initial-focus getter');
        }
        // dismiss button never mounted -> ref.current is null -> the getter resolves to false (no crash)
        expect(initialFocus()).toBe(false);
    });

    it.each([false, true])('suppresses only non-Tab initial focus and owns cleanup when Tab navigation=%s', (hadTabNavigation) => {
        // Given a narrow bottom-docked sheet whose Dismiss ref points at a real web control
        let captured: ReanimatedModalProps | undefined;
        let hasTabbed = hadTabNavigation;
        const dismissButton = document.createElement('button');
        document.body.appendChild(dismissButton);
        jest.doMock('react', () => React);
        jest.doMock('@components/Pressable/PressableWithoutFeedback', () => ({
            __esModule: true,
            default: function MockDismissButton({ref}: {ref?: React.Ref<HTMLButtonElement>}) {
                React.useImperativeHandle(ref, () => dismissButton);
                return null;
            },
        }));
        jest.doMock('@libs/hadTabNavigation', () => ({
            ...jest.requireActual<typeof HadTabNavigation>('@libs/hadTabNavigation'),
            __esModule: true,
            default: () => hasTabbed,
        }));
        jest.doMock('@hooks/useResponsiveLayout', () => {
            const {default: useResponsiveLayout} = jest.requireActual<{default: typeof UseResponsiveLayout}>('@hooks/useResponsiveLayout');
            return {
                __esModule: true,
                default: function useNarrowResponsiveLayout() {
                    return {...useResponsiveLayout(), isSmallScreenWidth: true};
                },
            };
        });
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                captured = props;
                return props.children;
            },
        }));
        const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');
        const onClose = jest.fn();
        const renderModal = (isVisible: boolean) => (
            <BaseModal
                isVisible={isVisible}
                type={CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
                onClose={onClose}
            >
                {null}
            </BaseModal>
        );
        const {rerender, unmount} = render(renderModal(true));
        const getInitialFocus = () => {
            const initialFocus = captured?.initialFocus;
            if (typeof initialFocus !== 'function') {
                throw new Error('Expected a bottom-docked initial-focus getter');
            }
            return initialFocus();
        };

        // When focus-trap evaluates the getter repeatedly before applying initial focus
        expect(getInitialFocus()).toBe(dismissButton);
        expect(getInitialFocus()).toBe(dismissButton);
        dismissButton.focus();

        // Then Dismiss stays first, without hiding a keyboard user's indicator
        expect(isFocusRingSuppressed(dismissButton)).toBe(!hadTabNavigation);

        // When keyboard navigation is established before another getter evaluation
        hasTabbed = true;
        getInitialFocus();

        // Then previously owned suppression is cleared rather than left on the keyboard target
        expect(isFocusRingSuppressed(dismissButton)).toBe(false);

        // When a non-keyboard sheet closes and later reopens
        hasTabbed = false;
        getInitialFocus();
        rerender(renderModal(false));

        // Then closing disposes suppression, and reopening can acquire it again
        expect(isFocusRingSuppressed(dismissButton)).toBe(false);
        rerender(renderModal(true));
        getInitialFocus();
        expect(isFocusRingSuppressed(dismissButton)).toBe(true);

        // When the visible sheet is removed without first closing
        unmount();

        // Then no suppression outlives its owner
        expect(isFocusRingSuppressed(dismissButton)).toBe(false);
        dismissButton.remove();
    });

    it.each([
        [CONST.MODAL.MODAL_TYPE.CENTERED, undefined, false, true],
        [CONST.MODAL.MODAL_TYPE.POPOVER, undefined, true, false],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, undefined, true, false],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, true, true, true],
    ])('publishes the covering lifecycle for a %s modal with override %s', (type, shouldTreatModalAsCovering, isPopover, isModalCovering) => {
        const willAlertModalBecomeVisible = jest.fn();
        const setModalCovering = jest.fn<void, [number, boolean]>();
        let captured: ReanimatedModalProps | undefined;
        // Keep the component under test on the same React instance as the renderer after jest.resetModules().
        jest.doMock('react', () => React);
        jest.doMock('@userActions/Modal', () => ({
            ...jest.requireActual<typeof ModalActions>('@userActions/Modal'),
            areAllModalsHidden: jest.fn(() => true),
            onModalDidClose: jest.fn(),
            setModalCovering,
            setModalVisibility: jest.fn(),
            willAlertModalBecomeVisible,
        }));
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                captured = props;
                return null;
            },
        }));
        const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');

        const {unmount} = render(
            <BaseModal
                isVisible
                type={type}
                shouldTreatModalAsCovering={shouldTreatModalAsCovering}
            >
                {null}
            </BaseModal>,
        );

        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(true, isPopover);
        expect(setModalCovering).toHaveBeenLastCalledWith(expect.any(Number), isModalCovering);

        captured?.onModalWillHide?.();
        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(false);
        expect(setModalCovering).toHaveBeenLastCalledWith(expect.any(Number), isModalCovering);

        unmount();
        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(false);
        expect(setModalCovering).toHaveBeenLastCalledWith(expect.any(Number), false);
    });

    it.each([
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, true, undefined, true],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, true, false, false],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, false, undefined, false],
        [CONST.MODAL.MODAL_TYPE.CENTERED, true, undefined, false],
    ])(
        'tells children whether a %s modal in landscape=%s with wrap override %s already scrolls them',
        (type, isInLandscapeMode, shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode, expectedIsContentWrappedInScrollView) => {
            // Given the orientation is forced and the modal renders its children, so a child can read the context BaseModal provides
            jest.doMock('react', () => React);
            jest.doMock('@libs/isInLandscapeMode', () => ({
                __esModule: true,
                default: () => isInLandscapeMode,
            }));
            jest.doMock('@components/Modal/ReanimatedModal', () => ({
                __esModule: true,
                default: ({children}: ReanimatedModalProps) => children,
            }));
            const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');
            const {default: ModalContext} = jest.requireActual<{default: typeof ModalContextType}>('@components/Modal/ModalContext');
            let isContentWrappedInScrollView: boolean | undefined;
            function ContextReader() {
                isContentWrappedInScrollView = React.useContext(ModalContext).isContentWrappedInScrollView;
                return null;
            }

            // When the modal is shown
            render(
                <BaseModal
                    isVisible
                    type={type}
                    shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode}
                >
                    <ContextReader />
                </BaseModal>,
            );

            // Then children learn they are already inside a vertical scroller only when BaseModal actually adds its landscape ScrollView,
            // so they don't nest a second one that would fight it for the drag gesture
            expect(isContentWrappedInScrollView).toBe(expectedIsContentWrappedInScrollView);
        },
    );

    it.each([
        [true, true, false, true],
        [true, false, false, false],
        [true, true, true, false],
        [false, true, false, false],
    ])(
        'shows the RHP resize handle on a right docked modal when visible=%s, resizable=%s, keeping its backdrop=%s',
        (isVisible, isResizableSingleRHP, shouldKeepRightDockedBackdropInNarrowPane, shouldShowHandle) => {
            // Given a wide window where the modal opens from inside the RHP, so it covers the RHP's card and its handle
            jest.doMock('react', () => React);
            jest.doMock('@hooks/useResponsiveLayout', () => {
                const {default: useResponsiveLayout} = jest.requireActual<{default: typeof UseResponsiveLayout}>('@hooks/useResponsiveLayout');
                return {
                    __esModule: true,
                    default: function useWideResponsiveLayoutInNarrowPaneModal() {
                        return {...useResponsiveLayout(), isSmallScreenWidth: false, isInNarrowPaneModal: true};
                    },
                };
            });
            jest.doMock('@hooks/useResizableSingleRHP', () => ({
                __esModule: true,
                default: () => ({isResizable: isResizableSingleRHP, isFloating: isResizableSingleRHP}),
            }));
            jest.doMock('@hooks/useSingleRHPWidth', () => ({
                __esModule: true,
                default: () => ({width: 500, min: 380, max: 800}),
            }));
            jest.doMock('@components/RHPResizeHandle', () => ({
                __esModule: true,
                default: () => <View testID="RHPResizeHandle" />,
            }));
            jest.doMock('@components/Modal/ReanimatedModal', () => ({
                __esModule: true,
                default: ({children}: ReanimatedModalProps) => children,
            }));
            const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');

            // When the modal renders
            render(
                <BaseModal
                    isVisible={isVisible}
                    type={CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED}
                    shouldKeepRightDockedBackdropInNarrowPane={shouldKeepRightDockedBackdropInNarrowPane}
                >
                    {null}
                </BaseModal>,
            );

            // Then it brings its own handle only while it is open and stacked on a resizable RHP, so the RHP stays draggable under it
            expect(screen.queryByTestId('RHPResizeHandle') !== null).toBe(shouldShowHandle);
        },
    );

    it('clears the covering entry when a transient reopen collapses back into the close', () => {
        const setModalCovering = jest.fn<void, [number, boolean]>();
        const modalProps: ReanimatedModalProps[] = [];
        jest.doMock('react', () => React);
        jest.doMock('@userActions/Modal', () => ({
            ...jest.requireActual<typeof ModalActions>('@userActions/Modal'),
            areAllModalsHidden: jest.fn(() => true),
            onModalDidClose: jest.fn(),
            setModalCovering,
            setModalVisibility: jest.fn(),
            willAlertModalBecomeVisible: jest.fn(),
        }));
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                modalProps.push(props);
                return null;
            },
        }));
        const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');

        const {rerender, unmount} = render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        const coveringModalID = setModalCovering.mock.calls.at(0)?.at(0);
        if (coveringModalID === undefined) {
            throw new Error('Expected a covering modal ID');
        }
        modalProps.at(-1)?.onModalWillShow?.();

        rerender(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        modalProps.at(-1)?.onModalWillHide?.();
        // A transient reopen collapses back to hidden before the exit transition completes.
        rerender(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        rerender(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );

        // The exit completes; ReanimatedModal invokes the freshest onModalHide prop, which observes the hidden state.
        modalProps.at(-1)?.onModalHide?.();
        expect(setModalCovering).toHaveBeenLastCalledWith(coveringModalID, false);

        unmount();
        expect(setModalCovering).toHaveBeenLastCalledWith(coveringModalID, false);
    });

    it('keeps the covering entry when the interrupted close completes after a reopen', () => {
        const setModalCovering = jest.fn<void, [number, boolean]>();
        const modalProps: ReanimatedModalProps[] = [];
        jest.doMock('react', () => React);
        jest.doMock('@userActions/Modal', () => ({
            ...jest.requireActual<typeof ModalActions>('@userActions/Modal'),
            areAllModalsHidden: jest.fn(() => true),
            onModalDidClose: jest.fn(),
            setModalCovering,
            setModalVisibility: jest.fn(),
            willAlertModalBecomeVisible: jest.fn(),
        }));
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                modalProps.push(props);
                return null;
            },
        }));
        const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');

        const {rerender, unmount} = render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        const coveringModalID = setModalCovering.mock.calls.at(0)?.at(0);
        if (coveringModalID === undefined) {
            throw new Error('Expected a covering modal ID');
        }
        modalProps.at(-1)?.onModalWillShow?.();

        rerender(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        modalProps.at(-1)?.onModalWillHide?.();
        // The modal is asked to re-show while the exit transition is still running.
        rerender(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );

        // The interrupted exit completes; the freshest onModalHide prop observes the visible state,
        // so the covering entry must survive and the window must not appear over the reopened modal.
        modalProps.at(-1)?.onModalHide?.();
        expect(setModalCovering).toHaveBeenLastCalledWith(coveringModalID, true);
        expect(setModalCovering).not.toHaveBeenCalledWith(coveringModalID, false);

        rerender(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        const closeStartProps = modalProps.at(-1);
        closeStartProps?.onModalWillHide?.();
        rerender(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );

        // Android invokes the callback retained when the close began (the reanimated exit snapshot), whose
        // closure predates the reopen. Current visibility must be read through the ref, not the closure.
        setModalCovering.mockClear();
        closeStartProps?.onModalHide?.();
        expect(setModalCovering).not.toHaveBeenCalledWith(coveringModalID, false);

        rerender(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
            >
                {null}
            </BaseModal>,
        );
        modalProps.at(-1)?.onModalWillHide?.();
        modalProps.at(-1)?.onModalHide?.();
        expect(setModalCovering).toHaveBeenLastCalledWith(coveringModalID, false);

        unmount();
        expect(setModalCovering).toHaveBeenLastCalledWith(coveringModalID, false);
    });

    it('resolves its ready-to-focus promise when it is unmounted while still visible', async () => {
        // Given a shown confirm modal, which makes every delayed composer focus wait until the modal is gone
        const modalProps: ReanimatedModalProps[] = [];
        jest.doMock('react', () => React);
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: (props: ReanimatedModalProps) => {
                modalProps.push(props);
                return null;
            },
        }));
        const {default: BaseModal} = jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal');
        const {default: ComposerFocusManager} = jest.requireActual<{default: typeof ComposerFocusManagerType}>('@libs/ComposerFocusManager');
        const {unmount} = render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CONFIRM}
            >
                {null}
            </BaseModal>,
        );
        modalProps.at(-1)?.onModalWillShow?.();
        let isReadyToFocus = false;
        ComposerFocusManager.isReadyToFocus().then(() => {
            isReadyToFocus = true;
        });
        await waitForBatchedUpdates();
        expect(isReadyToFocus).toBe(false);

        // When it is unmounted without its isVisible prop turning false, which is how the global modal stack closes a modal
        unmount();
        await waitForBatchedUpdates();

        // Then the wait is over, so a composer that asks for focus afterwards, like the inline edit composer, still gets it
        expect(isReadyToFocus).toBe(true);
    });

    function loadBaseModalWithStubbedReanimatedModal() {
        jest.doMock('react', () => React);
        jest.doMock('@components/Modal/ReanimatedModal', () => ({
            __esModule: true,
            default: () => null,
        }));
        return jest.requireActual<{default: typeof BaseModalComponent}>('@components/Modal/BaseModal').default;
    }

    it('calls onModalHide once when it is unmounted while still visible', () => {
        // Given a visible modal with an onModalHide spy
        const BaseModal = loadBaseModalWithStubbedReanimatedModal();
        const onModalHide = jest.fn();
        const {unmount} = render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
                onModalHide={onModalHide}
            >
                {null}
            </BaseModal>,
        );
        expect(onModalHide).not.toHaveBeenCalled();

        // When it is unmounted without its isVisible prop turning false, which is how the global modal stack or a removed owner closes a modal
        unmount();

        // Then onModalHide was called exactly once. Callers that hold state until the modal is gone, such as a menu holding a navigation bar's peek,
        // need the hide even when the modal's owner is removed, and it must not fire twice
        expect(onModalHide).toHaveBeenCalledTimes(1);
    });

    it('does not call onModalHide on unmount when it never became visible', () => {
        // Given a modal that is not visible from the start, so there is nothing to hide
        const BaseModal = loadBaseModalWithStubbedReanimatedModal();
        const onModalHide = jest.fn();
        const {unmount} = render(
            <BaseModal
                isVisible={false}
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
                onModalHide={onModalHide}
            >
                {null}
            </BaseModal>,
        );

        // When it is unmounted
        unmount();

        // Then onModalHide is not called, otherwise owners would release state they never acquired
        expect(onModalHide).not.toHaveBeenCalled();
    });
});
