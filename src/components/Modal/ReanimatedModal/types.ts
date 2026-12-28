import type FocusTrapForModalProps from '@components/FocusTrap/FocusTrapForModal/FocusTrapForModalProps';
import type {AnchorType} from '@components/PopoverProvider/types';

import type {AnimationIn, AnimationOut, AnimationProps} from '@libs/Animation/types';

import type CONST from '@src/CONST';

import type {ComponentRef, ReactNode, Ref, RefObject} from 'react';
import type {ModalProps, StyleProp, View, ViewProps, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

type SwipeDirection = ValueOf<typeof CONST.SWIPE_DIRECTION>;

type GestureHandlerProps = {
    /** Callback to be fired on swipe gesture. */
    onSwipeComplete?: () => void;

    swipeDirection?: SwipeDirection | SwipeDirection[];
};

type ModalFocusProps = {
    initialFocus?: FocusTrapForModalProps['initialFocus'];

    /** Whether to prevent the focus trap from scrolling the element into view. */
    shouldPreventScrollOnFocus?: boolean;

    /** Web only. Defaults to true, so a click outside or Escape releases focus. Pass false for a modal that ignores both. */
    shouldDeactivateFocusTrapOnOutsideInteraction?: boolean;

    /**
     * Whether the modal should enable the new focus manager.
     * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
     */
    shouldEnableNewFocusManagement?: boolean;

    /** Whether the element that had focus before the modal opened gets it back on close. Defaults to the inverse of `shouldEnableNewFocusManagement`. */
    shouldReturnFocus?: boolean;

    /**
     * The element that opened this modal, a popover's anchor. Used only when nothing held focus at activation time,
     * which is the case for triggers that blur themselves to avoid a focus ring (the FAB, the composer "+").
     */
    launcherRef?: RefObject<AnchorType>;
};

type ReanimatedModalProps = Pick<ModalProps, 'accessibilityLabel' | 'dataSet' | 'onClick' | 'onDismiss' | 'statusBarTranslucent' | 'navigationBarTranslucent' | 'supportedOrientations'> &
    AnimationProps &
    ModalFocusProps &
    GestureHandlerProps & {
        /** Content inside the modal */
        children: ReactNode;

        /** Style applied to the modal container */
        style?: StyleProp<ViewStyle>;

        /** Whether to avoid keyboard overlap during modal display */
        avoidKeyboard?: boolean;

        backdropColor?: string;
        backdropOpacity?: number;
        customBackdrop?: ReactNode;
        isVisible?: boolean;

        /** Callback when modal has fully appeared */
        onModalShow?: () => void;

        /** Callback when modal is about to appear */
        onModalWillShow?: () => void;

        /** Callback when modal has fully disappeared */
        onModalHide?: () => void;

        /** Callback when modal is about to disappear */
        onModalWillHide?: () => void;

        onBackdropPress?: () => void;

        /** Callback when the back button is pressed (on Android) */
        onBackButtonPress?: () => void;

        type?: ValueOf<typeof CONST.MODAL.MODAL_TYPE>;
        shouldIgnoreBackHandlerDuringTransition?: boolean;
    };

type BackdropProps = {
    /** Style applied to the modal backdrop */
    style: StyleProp<ViewStyle>;

    customBackdrop?: ReactNode;
    onBackdropPress?: () => void;
    animationInTiming?: number;

    /** Timing of animation on exit */
    animationOutTiming?: number;

    backdropOpacity?: number;
    isBackdropVisible: boolean;
};

type ContainerProps = Pick<ViewProps, 'pointerEvents'> & {
    /** Host node of the modal's content, used to tell whether focus is still inside this modal. */
    ref?: Ref<ComponentRef<typeof View>>;

    /** This function is called by open animation callback */
    onOpenCallBack: () => void;

    /** This function is called by close animation callback */
    onCloseCallBack: () => void;

    /** Animation played when modal shows */
    animationIn: AnimationIn;

    /** Animation played when modal disappears */
    animationOut: AnimationOut;
};

export default ReanimatedModalProps;
export type {BackdropProps, ContainerProps, GestureHandlerProps, ModalFocusProps, SwipeDirection};
