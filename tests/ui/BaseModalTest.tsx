import {render, screen} from '@testing-library/react-native';

import BaseModal from '@components/Modal/BaseModal';
import ModalContext from '@components/Modal/ModalContext';
import * as ReanimatedModalModule from '@components/Modal/ReanimatedModal';
import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';
import type PressableProps from '@components/Pressable/GenericPressable/types';
import * as PressableWithoutFeedbackModule from '@components/Pressable/PressableWithoutFeedback';
import * as RHPResizeHandleModule from '@components/RHPResizeHandle';

import * as useResizableSingleRHPModule from '@hooks/useResizableSingleRHP';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import * as useSingleRHPWidthModule from '@hooks/useSingleRHPWidth';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import * as HadTabNavigation from '@libs/hadTabNavigation';
import * as isInLandscapeModeModule from '@libs/isInLandscapeMode';
import Navigation from '@libs/Navigation/Navigation';
import * as SuppressFocusRingModule from '@libs/suppressFocusRing';

import * as ModalActions from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/suppressFocusRing', () => jest.requireActual<typeof SuppressFocusRingModule>('../../src/libs/suppressFocusRing/index.web.ts'));

function stubReanimatedModal(renderModal: (props: ReanimatedModalProps) => React.ReactNode = () => null) {
    const modalProps: ReanimatedModalProps[] = [];
    jest.spyOn(ReanimatedModalModule, 'default').mockImplementation((props: ReanimatedModalProps) => {
        modalProps.push(props);
        return <>{renderModal(props)}</>;
    });
    return modalProps;
}

function stubModalActions() {
    jest.spyOn(ModalActions, 'areAllModalsHidden').mockReturnValue(true);
    jest.spyOn(ModalActions, 'onModalDidClose').mockImplementation(() => {});
    jest.spyOn(ModalActions, 'setModalVisibility').mockImplementation(() => {});
    return {
        setModalCovering: jest.spyOn(ModalActions, 'setModalCovering').mockImplementation(() => {}),
        willAlertModalBecomeVisible: jest.spyOn(ModalActions, 'willAlertModalBecomeVisible').mockImplementation(() => {}),
    };
}

describe('BaseModal', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('passes a non-null initialFocus for a bottom-docked modal when the dismiss-button ref is unmounted', () => {
        // focus-trap throws when `initialFocus` resolves to `null` (vs `false`/`undefined`). For a bottom-docked
        // modal, the dismiss-button ref can be `null` by the time focus-trap reads it (the read is deferred), so
        // the getter must coerce that `null` to `false`.
        const modalProps = stubReanimatedModal();

        render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
                onClose={jest.fn()}
            >
                {null}
            </BaseModal>,
        );

        const initialFocus = modalProps.at(-1)?.initialFocus;
        expect(typeof initialFocus).toBe('function');
        if (typeof initialFocus !== 'function') {
            throw new Error('Expected the bottom-docked modal to provide an initial-focus getter');
        }
        // dismiss button never mounted -> ref.current is null -> the getter resolves to false (no crash)
        expect(initialFocus()).toBe(false);
    });

    it.each([false, true])('suppresses only non-Tab initial focus when Tab navigation=%s', (hadTabNavigation) => {
        // Given a narrow bottom-docked sheet whose Dismiss ref points at a real web control
        const dismissButton = document.createElement('div');
        dismissButton.tabIndex = 0;
        document.body.appendChild(dismissButton);
        function MockDismissButton({ref}: PressableProps) {
            React.useImperativeHandle(ref, () => dismissButton);
            return <View />;
        }
        jest.spyOn(PressableWithoutFeedbackModule, 'default').mockImplementation(MockDismissButton);
        jest.spyOn(HadTabNavigation, 'default').mockReturnValue(hadTabNavigation);
        const useResponsiveLayout = useResponsiveLayoutModule.default;
        jest.spyOn(useResponsiveLayoutModule, 'default').mockImplementation(() => ({...useResponsiveLayout(), isSmallScreenWidth: true}));
        const modalProps = stubReanimatedModal((props) => props.children);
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
        render(renderModal(true));
        const getInitialFocus = () => {
            const initialFocus = modalProps.at(-1)?.initialFocus;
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
        expect(SuppressFocusRingModule.isFocusRingSuppressed(dismissButton)).toBe(!hadTabNavigation);

        dismissButton.remove();
    });

    it.each([
        [CONST.MODAL.MODAL_TYPE.CENTERED, undefined, false, true],
        [CONST.MODAL.MODAL_TYPE.POPOVER, undefined, true, false],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, undefined, true, false],
        [CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, true, true, true],
    ])('publishes the covering lifecycle for a %s modal with override %s', (type, shouldTreatModalAsCovering, isPopover, isModalCovering) => {
        const {setModalCovering, willAlertModalBecomeVisible} = stubModalActions();
        const modalProps = stubReanimatedModal();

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

        modalProps.at(-1)?.onModalWillHide?.();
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
            jest.spyOn(isInLandscapeModeModule, 'default').mockReturnValue(isInLandscapeMode);
            stubReanimatedModal(({children}) => children);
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
            const useResponsiveLayout = useResponsiveLayoutModule.default;
            jest.spyOn(useResponsiveLayoutModule, 'default').mockImplementation(() => ({...useResponsiveLayout(), isSmallScreenWidth: false, isInNarrowPaneModal: true}));
            jest.spyOn(useResizableSingleRHPModule, 'default').mockReturnValue({isResizable: isResizableSingleRHP, isFloating: isResizableSingleRHP});
            jest.spyOn(useSingleRHPWidthModule, 'default').mockReturnValue({width: 500, bounds: {min: 380, max: 800}});
            jest.spyOn(RHPResizeHandleModule, 'default').mockImplementation(() => <View testID="RHPResizeHandle" />);
            stubReanimatedModal(({children}) => children);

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
        const {setModalCovering} = stubModalActions();
        const modalProps = stubReanimatedModal();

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
        const {setModalCovering} = stubModalActions();
        const modalProps = stubReanimatedModal();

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
        const modalProps = stubReanimatedModal();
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

    it('calls onModalHide once when it is unmounted while still visible', () => {
        // Given a visible modal with an onModalHide spy
        stubReanimatedModal();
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
        stubReanimatedModal();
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

    it.each([
        ['closes', false],
        ['is unmounted while still visible', true],
    ])('reports only the RHP as visible when the last modal over a focused RHP %s', async (_description, shouldUnmountWhileVisible) => {
        // Given a popover shown over a focused RHP screen
        await Onyx.clear();
        jest.spyOn(Navigation, 'isTopmostRouteModalScreen').mockReturnValue(true);
        const modalProps = stubReanimatedModal();
        const onClose = jest.fn();
        const renderModal = (isVisible: boolean) => (
            <BaseModal
                isVisible={isVisible}
                type={CONST.MODAL.MODAL_TYPE.POPOVER}
                onClose={onClose}
            >
                {null}
            </BaseModal>
        );
        ModalActions.setModalScreenVisibility(true);
        const {rerender, unmount} = render(renderModal(true));
        modalProps.at(-1)?.onModalShow?.();
        await waitForBatchedUpdates();
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(expect.objectContaining({isVisible: true, isModalComponentVisible: true}));

        // When the popover goes away and the RHP screen stays focused
        if (shouldUnmountWhileVisible) {
            unmount();
        } else {
            rerender(renderModal(false));
            modalProps.at(-1)?.onModalHide?.();
        }
        await waitForBatchedUpdates();

        // Then the RHP still counts as a visible modal, but no modal component does, otherwise background tabs would never freeze again
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(expect.objectContaining({isVisible: true, isModalComponentVisible: false}));
    });
});
