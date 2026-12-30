/* eslint-disable testing-library/no-unnecessary-act -- This suite drives a React DOM root directly. */
import {screen, within} from '@testing-library/dom';

import type * as DialogLabelContextModule from '@components/DialogLabelContext';
import type HeaderTitleComponent from '@components/HeaderTitle';
import type ReanimatedModalComponent from '@components/Modal/ReanimatedModal';
import type ScreenWrapperStatusContextValue from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import type {ComponentRef, ReactNode, Ref} from 'react';
import type {View as RNView} from 'react-native';

import React, {act, useEffect, useEffectEvent, useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as Reanimated from 'react-native-reanimated';

// The native Jest setup caches native components, so reload the real ones with the web adapter and the same React instance.
jest.resetModules();
jest.doMock('react', () => React);
jest.doMock('react-native-reanimated', () => ({...Reanimated, LayoutAnimationConfig: ({children}: {children: ReactNode}) => children}));
jest.mock('react-native', () => jest.requireActual<Record<string, unknown>>('react-native-web'));
jest.mock('@libs/getPlatform', () => ({__esModule: true, default: () => 'web'}));
jest.mock('@libs/hadTabNavigation', () => ({__esModule: true, default: () => true}));
jest.mock('@libs/claimInitialFocus', () => jest.requireActual<Record<string, unknown>>('../../src/libs/claimInitialFocus.web.ts'));
jest.mock('@hooks/useDialogContainerFocus', () => jest.requireActual<Record<string, unknown>>('../../src/hooks/useDialogContainerFocus/index.web.ts'));
jest.mock('@hooks/useAccessibilityAnnouncement', () => jest.requireActual<Record<string, unknown>>('../../src/hooks/useAccessibilityAnnouncement/index.web.ts'));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => (key === 'common.dialogOpened' ? 'dialog' : key)})}));
jest.mock('@components/HeaderTitle/HeaderTitleSubtitleLink', () => ({__esModule: true, default: () => null}));
jest.mock('@components/FocusTrap/FocusTrapForModal', () => jest.requireActual<Record<string, unknown>>('../../src/components/FocusTrap/FocusTrapForModal/index.web.tsx'));
jest.mock('@components/Modal/ModalVerticalBar', () => jest.requireActual<Record<string, unknown>>('../../src/components/Modal/ModalVerticalBar/index.tsx'));
jest.mock('@components/Modal/ReanimatedModal/Backdrop', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Modal/ReanimatedModal/useBackButtonHandler', () =>
    jest.requireActual<Record<string, unknown>>('../../src/components/Modal/ReanimatedModal/useBackButtonHandler/index.web.ts'),
);
jest.mock('@components/Modal/ReanimatedModal/Container', () => ({__esModule: true, default: MockContainer}));

const {View} = jest.requireActual<{View: typeof RNView}>('react-native-web');
const {DialogLabelProvider, useDialogLabelData} = jest.requireActual<typeof DialogLabelContextModule>('@components/DialogLabelContext');
const HeaderTitle = jest.requireActual<{default: typeof HeaderTitleComponent}>('@components/HeaderTitle').default;
const ReanimatedModal = jest.requireActual<{default: typeof ReanimatedModalComponent}>('@components/Modal/ReanimatedModal').default;
const ScreenWrapperStatusContext = jest.requireActual<{default: typeof ScreenWrapperStatusContextValue}>('@components/ScreenWrapper/ScreenWrapperStatusContext').default;

const PANE_TITLE = 'Create expense';
const PICKER_TITLE = 'Select a currency';
const openedScreenStatus = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false};

type MockContainerProps = {children: ReactNode; ref: Ref<ComponentRef<typeof View>>; onOpenCallBack: () => void};

/** Opens without an animation. */
function MockContainer({children, ref, onOpenCallBack}: MockContainerProps) {
    const reportOpen = useEffectEvent(onOpenCallBack);
    useEffect(() => reportOpen(), []);
    return <View ref={ref}>{children}</View>;
}

function TestButton({name}: {name: string}) {
    return (
        <View
            role="button"
            tabIndex={0}
            aria-label={name}
        />
    );
}

function PaneFrame({children, onRef}: {children: ReactNode; onRef: (node: ComponentRef<typeof View> | null) => void}) {
    const {dialogAriaLabel} = useDialogLabelData();
    return (
        <View
            ref={onRef}
            role="dialog"
            aria-modal
            aria-label={dialogAriaLabel}
        >
            {children}
        </View>
    );
}

/** The side pane as the navigator builds it, with one titled screen that renders `children`. */
function Pane({children}: {children: ReactNode}) {
    const [paneNode, setPaneNode] = useState<ComponentRef<typeof View> | null>(null);
    return (
        <DialogLabelProvider
            containerNode={paneNode}
            hasDialogSemantics
        >
            <PaneFrame onRef={setPaneNode}>
                <ScreenWrapperStatusContext.Provider value={openedScreenStatus}>
                    <HeaderTitle dialogLabel={PANE_TITLE}>
                        <TestButton name="Pane back" />
                        <HeaderTitle.Text>{PANE_TITLE}</HeaderTitle.Text>
                    </HeaderTitle>
                    {children}
                </ScreenWrapperStatusContext.Provider>
            </PaneFrame>
        </DialogLabelProvider>
    );
}

describe('Modal name on web', () => {
    let container: HTMLDivElement;
    let root: ReturnType<typeof createRoot>;

    beforeEach(() => {
        jest.useFakeTimers();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        jest.useRealTimers();
    });

    // Focus moves and the title is announced on timers.
    const renderAndSettle = async (element: ReactNode) => {
        await act(async () => {
            root.render(element);
        });
        await act(async () => {
            await jest.runAllTimersAsync();
        });
    };

    const renderPicker = (isVisible: boolean) =>
        renderAndSettle(
            <Pane>
                <ReanimatedModal isVisible={isVisible}>
                    <HeaderTitle dialogLabel={PICKER_TITLE}>
                        <TestButton name="Picker back" />
                        <HeaderTitle.Text>{PICKER_TITLE}</HeaderTitle.Text>
                    </HeaderTitle>
                </ReanimatedModal>
            </Pane>,
        );

    it('names a modal after its own title and keeps the name of the side pane behind it', async () => {
        // Given a side pane that a screen reader knows by the title of its screen
        await renderPicker(false);
        expect(screen.getByRole('dialog', {name: PANE_TITLE})).toBeTruthy();

        // When a picker opens over the pane
        await renderPicker(true);

        // Then each dialog has its own title as its name, so the user can tell which one they are in
        const picker = screen.getByRole('dialog', {name: PICKER_TITLE});
        expect(within(picker).getByRole('heading', {name: PICKER_TITLE})).toBeTruthy();
        expect(screen.getByRole('dialog', {name: PANE_TITLE})).toBeTruthy();
    });

    it('moves keyboard focus into the modal and says its title', async () => {
        // Given a keyboard user in the side pane
        await renderPicker(false);

        // When a picker opens over the pane
        await renderPicker(true);

        // Then focus lands inside the picker, because the pane behind it can't be used, and the picker is announced
        expect(document.activeElement).toBe(screen.getByRole('button', {name: 'Picker back'}));
        expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe(`${PICKER_TITLE}, dialog`);
    });

    it('leaves focus alone when the title of the modal is not announced', async () => {
        // Given a confirmation, whose Enter key confirms as long as no other button has focus
        const renderConfirmation = (isVisible: boolean) =>
            renderAndSettle(
                <Pane>
                    <ReanimatedModal isVisible={isVisible}>
                        <HeaderTitle>
                            <HeaderTitle.Text>Delete expense</HeaderTitle.Text>
                        </HeaderTitle>
                        <TestButton name="Cancel" />
                    </ReanimatedModal>
                </Pane>,
            );
        await renderConfirmation(false);

        // When it opens over the pane
        await renderConfirmation(true);

        // Then focus doesn't move to Cancel, where Enter would cancel instead
        expect(document.activeElement).not.toBe(screen.getByRole('button', {name: 'Cancel'}));
    });
});
