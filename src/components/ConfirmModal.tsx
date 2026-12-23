import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ButtonVariant} from '@styles/utils/types';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactNode} from 'react';
import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';

import type BaseModalProps from './Modal/types';

import ConfirmContent from './ConfirmContent';
import Modal from './Modal';

type ConfirmModalProps = {
    /** Title of the modal */
    title?: string;

    /** A callback to call when the form has been submitted */
    onConfirm: () => void | Promise<void>;

    /** A callback to call when the form has been closed */
    onCancel?: () => void;

    onBackdropPress?: () => void;

    /** Modal visibility */
    isVisible: boolean;

    /** Confirm button text */
    confirmText?: string;

    /** Cancel button text */
    cancelText?: string;

    confirmButtonTestID?: string;
    cancelButtonTestID?: string;

    /** Modal content text/element */
    prompt?: string | ReactNode;

    /** Subtitle shown between the title and the prompt. Stays fixed above the prompt when the prompt is scrollable. */
    subtitle?: string | ReactNode;

    buttonVariant?: ButtonVariant;
    shouldDisableConfirmButtonWhenOffline?: boolean;
    shouldShowCancelButton?: boolean;
    /** Allow Enter to confirm even when the confirm button is not focused. */
    shouldEnableConfirmShortcut?: boolean;

    /** Callback method fired when the modal is hidden */
    onModalHide?: () => void;

    /** Should we announce the Modal visibility changes? */
    shouldSetModalVisibility?: boolean;

    /** Icon to display above the title */
    iconSource?: IconAsset;

    /** Fill color for the Icon */
    iconFill?: string | false;

    iconWidth?: number;
    iconHeight?: number;
    shouldCenterIcon?: boolean;
    shouldShowDismissIcon?: boolean;
    titleContainerStyles?: StyleProp<ViewStyle>;
    titleStyles?: StyleProp<TextStyle>;

    /** Maximum number of lines before the title truncates. 0 shows the full title */
    numberOfTitleLines?: number;

    promptStyles?: StyleProp<TextStyle>;
    subtitleStyles?: StyleProp<TextStyle>;
    iconAdditionalStyles?: StyleProp<ViewStyle>;

    /** Whether to center the icon / text content */
    shouldCenterContent?: boolean;

    shouldStackButtons?: boolean;
    shouldReverseStackedButtons?: boolean;
    image?: IconAsset;
    imageStyles?: StyleProp<ViewStyle>;
    imageWidth?: number;
    imageHeight?: number;
    shouldFitImageToContainer?: boolean;

    /**
     * Whether the modal should enable the new focus manager.
     * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
     * */
    shouldEnableNewFocusManagement?: boolean;

    /** How to re-focus after the modal is dismissed */
    restoreFocusType?: BaseModalProps['restoreFocusType'];

    /** Whether the confirm button is loading */
    isConfirmLoading?: boolean;

    /** Whether the confirm button is disabled */
    isConfirmDisabled?: boolean;

    /** Element shown on the right of the title and the subtitle, centered against both */
    titleRightElement?: ReactNode;

    /** Whether to show a loading indicator next to the title */
    isTitleLoading?: boolean;

    /** Whether to handle navigation back when modal show. */
    shouldHandleNavigationBack?: boolean;

    shouldIgnoreBackHandlerDuringTransition?: boolean;

    /** Merged into the modal container after default confirm styles (e.g. `width` overrides `variables.sideBarWidth` on wide screens). */
    innerContainerStyle?: ViewStyle;

    /** Whether the prompt should be scrollable when it is taller than the screen (e.g. a long list of items) */
    shouldEnablePromptScroll?: boolean;

    /** Force the confirm button to use the success style even when no cancel button is shown */
    shouldUseSuccessStyleForConfirm?: boolean;
};

/**
 * @deprecated Use @hooks/useConfirmModal instead. This leverages the global modal system in @components/Modal/Global instead, which prevents consumers from having to manage modal state and keeps the JSX tree lean.
 */
function ConfirmModal({
    confirmText = '',
    cancelText = '',
    confirmButtonTestID,
    cancelButtonTestID,
    prompt = '',
    subtitle,
    subtitleStyles,
    buttonVariant = CONST.BUTTON_VARIANT.SUCCESS,
    onCancel = () => {},
    onBackdropPress,
    shouldDisableConfirmButtonWhenOffline = false,
    shouldShowCancelButton = true,
    shouldEnableConfirmShortcut,
    shouldSetModalVisibility = true,
    title = '',
    iconSource,
    onModalHide = () => {},
    titleStyles,
    numberOfTitleLines,
    iconAdditionalStyles,
    promptStyles,
    shouldCenterContent = false,
    shouldStackButtons = true,
    isVisible,
    onConfirm,
    image,
    imageStyles,
    imageWidth,
    imageHeight,
    shouldFitImageToContainer = false,
    iconWidth,
    iconHeight,
    iconFill,
    shouldCenterIcon,
    shouldShowDismissIcon,
    titleContainerStyles,
    shouldReverseStackedButtons,
    shouldEnableNewFocusManagement,
    restoreFocusType,
    isConfirmLoading,
    isConfirmDisabled,
    isTitleLoading,
    titleRightElement,
    shouldHandleNavigationBack,
    shouldIgnoreBackHandlerDuringTransition,
    innerContainerStyle,
    shouldEnablePromptScroll = false,
    shouldUseSuccessStyleForConfirm,
}: ConfirmModalProps) {
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use the correct modal type
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const styles = useThemeStyles();

    // Previous state needed for exiting animation to play correctly.
    const prevVisible = usePrevious(isVisible);

    // Perf: Prevents from rendering whole confirm modal on initial render.
    if (!isVisible && !prevVisible) {
        return null;
    }

    return (
        <Modal
            onClose={onCancel}
            onBackdropPress={onBackdropPress}
            isVisible={isVisible}
            shouldSetModalVisibility={shouldSetModalVisibility}
            shouldTreatModalAsCovering
            onModalHide={onModalHide}
            type={isSmallScreenWidth ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={innerContainerStyle ? {...styles.pv0, ...innerContainerStyle} : styles.pv0}
            shouldEnableNewFocusManagement={shouldEnableNewFocusManagement}
            restoreFocusType={restoreFocusType}
            shouldHandleNavigationBack={shouldHandleNavigationBack}
            shouldIgnoreBackHandlerDuringTransition={shouldIgnoreBackHandlerDuringTransition}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <ConfirmContent
                title={title}
                /* Disable onConfirm function if the modal is being dismissed, otherwise the confirmation
            function can be triggered multiple times if the user clicks on the button multiple times. */
                onConfirm={() => (isVisible ? onConfirm() : undefined)}
                onCancel={onCancel}
                confirmText={confirmText}
                cancelText={cancelText}
                confirmButtonTestID={confirmButtonTestID}
                cancelButtonTestID={cancelButtonTestID}
                prompt={prompt}
                subtitle={subtitle}
                subtitleStyles={subtitleStyles}
                buttonVariant={buttonVariant}
                isVisible={isVisible}
                shouldDisableConfirmButtonWhenOffline={shouldDisableConfirmButtonWhenOffline}
                shouldShowCancelButton={shouldShowCancelButton}
                shouldEnableConfirmShortcut={shouldEnableConfirmShortcut}
                shouldCenterContent={shouldCenterContent}
                iconSource={iconSource}
                contentStyles={isSmallScreenWidth && shouldShowDismissIcon ? styles.mt2 : undefined}
                iconFill={iconFill}
                iconHeight={iconHeight}
                iconWidth={iconWidth}
                shouldCenterIcon={shouldCenterIcon}
                shouldShowDismissIcon={shouldShowDismissIcon}
                titleContainerStyles={titleContainerStyles}
                iconAdditionalStyles={iconAdditionalStyles}
                titleStyles={titleStyles}
                numberOfTitleLines={numberOfTitleLines}
                promptStyles={promptStyles}
                shouldStackButtons={shouldStackButtons}
                shouldReverseStackedButtons={shouldReverseStackedButtons}
                image={image}
                imageStyles={imageStyles}
                imageWidth={imageWidth}
                imageHeight={imageHeight}
                shouldFitImageToContainer={shouldFitImageToContainer}
                isConfirmLoading={isConfirmLoading}
                isConfirmDisabled={isConfirmDisabled}
                isTitleLoading={isTitleLoading}
                titleRightElement={titleRightElement}
                shouldEnablePromptScroll={shouldEnablePromptScroll}
                shouldUseSuccessStyleForConfirm={shouldUseSuccessStyleForConfirm}
            />
        </Modal>
    );
}

export default ConfirmModal;
export type {ConfirmModalProps};
