import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';

import {isMobile} from '@libs/Browser';
import RHP_FLOATING_CARD_INSET from '@libs/Navigation/helpers/rhpFloatingCardInset';
import {getSingleRHPWidthStyleValue} from '@libs/Navigation/helpers/singleRHPWidth';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {ThemeStyles} from '@styles/index';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type ModalType from '@src/types/utils/ModalType';

import type {ViewStyle} from 'react-native';
import type {Writable} from 'type-fest';

import type StyleUtilGenerator from './types';

function getCenteredModalStyles(styles: ThemeStyles, windowWidth: number, isSmallScreenWidth: boolean, isFullScreenWhenSmall = false): ViewStyle {
    const modalStyles = styles.centeredModalStyles(isSmallScreenWidth, isFullScreenWhenSmall);

    return {
        borderWidth: modalStyles.borderWidth,
        width: isSmallScreenWidth ? '100%' : windowWidth - modalStyles.marginHorizontal * 2,
    };
}

type WindowDimensions = {
    windowWidth: number;
    windowHeight: number;
    isSmallScreenWidth: boolean;
    shouldUseNarrowLayout?: boolean;

    /** Whether a phone is held sideways, from useResponsiveLayout. A phone keeps its full width sheets then, even in a window wider than the mobile breakpoint. */
    isInLandscapeMode?: boolean;
};

type GetModalStyles = {
    modalStyle: ViewStyle;
    modalContainerStyle: ViewStyle;
    swipeDirection: ReanimatedModalProps['swipeDirection'];
    animationIn: ReanimatedModalProps['animationIn'];
    animationOut: ReanimatedModalProps['animationOut'];
    hideBackdrop: boolean;
    shouldAddTopSafeAreaMargin: boolean;
    shouldAddBottomSafeAreaMargin: boolean;
    shouldAddBottomSafeAreaPadding: boolean;
    shouldAddTopSafeAreaPadding: boolean;

    /** Whether the modal reaches the sides of the window and needs padding for their safe area. A card in the middle of the window doesn't. */
    shouldAddSideSafeAreaPadding: boolean;
};

type GetModalStylesOptions = {
    type: ModalType | undefined;
    windowDimensions: WindowDimensions;
    popoverAnchorPosition?: ViewStyle;
    innerContainerStyle?: ViewStyle;
    outerStyle?: ViewStyle;
    shouldUseModalPaddingStyle?: boolean;
    safeAreaOptions?: {
        shouldDisableBottomSafeAreaPadding?: boolean;
        modalOverlapsWithTopSafeArea?: boolean;
    };
    enableEdgeToEdgeBottomSafeAreaPadding?: boolean;
    shouldDisplayBelowModals?: boolean;
    isStackedOnRHP?: boolean;

    /** Saved width of the resizable single RHP this right docked modal is stacked on. Its card covers the RHP's card, so it follows a drag live. */
    stackedResizableRHPWidth?: number;
};

type GetModalStylesStyleUtil = {
    getModalStyles: (options: GetModalStylesOptions) => GetModalStyles;
};

const createModalStyleUtils: StyleUtilGenerator<GetModalStylesStyleUtil> = ({theme, styles}) => ({
    getModalStyles: ({
        type,
        windowDimensions,
        popoverAnchorPosition = {},
        innerContainerStyle = {},
        outerStyle = {},
        shouldUseModalPaddingStyle = true,
        safeAreaOptions = {modalOverlapsWithTopSafeArea: false, shouldDisableBottomSafeAreaPadding: false},
        enableEdgeToEdgeBottomSafeAreaPadding = false,
        shouldDisplayBelowModals = false,
        isStackedOnRHP = false,
        stackedResizableRHPWidth,
    }): GetModalStyles => {
        const {windowWidth, windowHeight, isSmallScreenWidth, isInLandscapeMode = false} = windowDimensions;

        // A tablet or an unfolded foldable phone is the only small screen width device whose window is wider than the mobile
        // breakpoint outside landscape mode. Held sideways, a sheet across its whole window would be too wide to read, so it
        // becomes a card in the middle of the window that still rises from the bottom edge, as iOS shows sheets on an iPad.
        // Held upright, the window is narrow enough for the sheet to span it, as it does on a phone.
        const shouldShowBottomDockedModalAsCard = isSmallScreenWidth && !isInLandscapeMode && windowWidth > variables.mobileResponsiveWidthBreakpoint && windowWidth > windowHeight;

        let modalStyle: GetModalStyles['modalStyle'] = {
            margin: 0,
            ...outerStyle,
            zIndex: variables.modalBaseZIndex,
        };

        let modalContainerStyle: Writable<GetModalStyles['modalContainerStyle']>;
        let swipeDirection: GetModalStyles['swipeDirection'];
        let animationIn: GetModalStyles['animationIn'];
        let animationOut: GetModalStyles['animationOut'];
        let hideBackdrop = false;
        let shouldAddBottomSafeAreaMargin = false;
        let shouldAddTopSafeAreaMargin = false;
        let shouldAddBottomSafeAreaPadding = false;
        let shouldAddTopSafeAreaPadding = false;
        let shouldAddSideSafeAreaPadding = true;

        switch (type) {
            case CONST.MODAL.MODAL_TYPE.FULLSCREEN:
                modalStyle = {...modalStyle, height: '100%'};
                modalContainerStyle = {};
                swipeDirection = 'down';
                animationIn = 'slideInUp';
                animationOut = 'slideOutDown';
                break;
            case CONST.MODAL.MODAL_TYPE.CONFIRM:
                // A confirm modal is one that has a visible backdrop
                // and can be dismissed by clicking outside of the modal.
                modalStyle = {
                    ...modalStyle,
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100%',
                };
                modalContainerStyle = {
                    boxShadow: theme.shadow,
                    borderRadius: variables.componentBorderRadiusLarge,
                    overflow: 'hidden',
                    width: variables.sideBarWidth,
                };

                // setting this to undefined we effectively disable the
                // ability to swipe our modal
                swipeDirection = undefined;
                animationIn = 'fadeIn';
                animationOut = 'fadeOut';
                break;
            case CONST.MODAL.MODAL_TYPE.CENTERED:
                // A centered modal is one that has a visible backdrop
                // and can be dismissed by clicking outside of the modal.
                // This modal should take up the entire visible area when
                // viewed on a smaller device (e.g. mobile or mobile web).
                modalStyle = {
                    ...modalStyle,
                    alignItems: 'center',
                    height: '100%',
                };
                modalContainerStyle = {
                    boxShadow: theme.shadow,
                    flex: 1,
                    marginTop: isSmallScreenWidth ? 0 : 20,
                    marginBottom: isSmallScreenWidth ? 0 : 20,
                    borderRadius: isSmallScreenWidth ? 0 : variables.componentBorderRadiusLarge,
                    overflow: 'hidden',
                    ...getCenteredModalStyles(styles, windowWidth, isSmallScreenWidth),
                };

                // Allow this modal to be dismissed with a swipe down or swipe right
                swipeDirection = ['down', 'right'];
                animationIn = isSmallScreenWidth ? 'slideInRight' : 'fadeIn';
                animationOut = isSmallScreenWidth ? 'slideOutRight' : 'fadeOut';
                shouldAddTopSafeAreaMargin = !isSmallScreenWidth;
                shouldAddBottomSafeAreaMargin = !isSmallScreenWidth;
                shouldAddTopSafeAreaPadding = isSmallScreenWidth;
                shouldAddBottomSafeAreaPadding = false;
                break;
            case CONST.MODAL.MODAL_TYPE.CENTERED_SWIPEABLE_TO_RIGHT:
                // A centered modal is one that has a visible backdrop
                // and can be dismissed by clicking outside of the modal.
                // This modal should take up the entire visible area when
                // viewed on a smaller device (e.g. mobile or mobile web).
                modalStyle = {
                    ...modalStyle,
                    alignItems: 'center',
                    height: '100%',
                };
                modalContainerStyle = {
                    boxShadow: theme.shadow,
                    flex: 1,
                    marginTop: isSmallScreenWidth ? 0 : 20,
                    marginBottom: isSmallScreenWidth ? 0 : 20,
                    borderRadius: isSmallScreenWidth ? 0 : variables.componentBorderRadiusLarge,
                    overflow: 'hidden',
                    ...getCenteredModalStyles(styles, windowWidth, isSmallScreenWidth),
                };

                // Allow this modal to be dismissed with a swipe to the right, required when we want to have a list in centered modal
                swipeDirection = ['right'];
                animationIn = isSmallScreenWidth ? 'slideInRight' : 'fadeIn';
                animationOut = isSmallScreenWidth ? 'slideOutRight' : 'fadeOut';
                shouldAddTopSafeAreaMargin = !isSmallScreenWidth;
                shouldAddBottomSafeAreaMargin = !isSmallScreenWidth;
                shouldAddTopSafeAreaPadding = isSmallScreenWidth;
                shouldAddBottomSafeAreaPadding = false;
                break;
            case CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE:
                // A centered modal that cannot be dismissed with a swipe.
                modalStyle = {
                    ...modalStyle,
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                };
                modalContainerStyle = {
                    boxShadow: theme.shadow,
                    flex: 1,
                    marginTop: isSmallScreenWidth ? 0 : 20,
                    marginBottom: isSmallScreenWidth ? 0 : 20,
                    borderRadius: isSmallScreenWidth ? 0 : variables.componentBorderRadiusLarge,
                    overflow: 'hidden',
                    ...getCenteredModalStyles(styles, windowWidth, isSmallScreenWidth, true),
                };
                swipeDirection = undefined;
                animationIn = isSmallScreenWidth ? 'slideInRight' : 'fadeIn';
                animationOut = isSmallScreenWidth ? 'slideOutRight' : 'fadeOut';
                shouldAddTopSafeAreaMargin = !isSmallScreenWidth;
                shouldAddBottomSafeAreaMargin = !isSmallScreenWidth;
                shouldAddTopSafeAreaPadding = isSmallScreenWidth;
                shouldAddBottomSafeAreaPadding = false;
                break;
            case CONST.MODAL.MODAL_TYPE.CENTERED_SMALL:
                // A centered modal that takes up the minimum possible screen space on all devices
                modalStyle = {
                    ...modalStyle,
                    alignItems: 'center',
                    height: '100%',
                };
                modalContainerStyle = {
                    boxShadow: theme.shadow,
                    borderRadius: variables.componentBorderRadiusLarge,
                    borderWidth: 0,
                    marginTop: 'auto',
                    marginBottom: 'auto',
                };

                // Allow this modal to be dismissed with a swipe down or swipe right
                swipeDirection = ['down', 'right'];
                animationIn = 'fadeIn';
                animationOut = 'fadeOut';
                shouldAddTopSafeAreaMargin = false;
                shouldAddBottomSafeAreaMargin = false;
                shouldAddTopSafeAreaPadding = false;
                shouldAddBottomSafeAreaPadding = false;
                break;
            case CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED:
                modalStyle = {
                    ...modalStyle,
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    height: '100%',
                    zIndex: shouldDisplayBelowModals ? variables.modalLowestZIndex : variables.modalBaseZIndex,
                };
                modalContainerStyle = {
                    width: '100%',
                    borderTopLeftRadius: variables.componentBorderRadiusLarge,
                    borderTopRightRadius: variables.componentBorderRadiusLarge,
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxShadow: theme.shadow,
                    // Workaround for Safari not supporting interactive-widget=resizes-content, sets max height of a container modal.
                    // This allows better scrolling experience after keyboard shows for modals with input, that are larger than remaining screen height.
                    // More info https://github.com/Expensify/App/pull/62799#issuecomment-2943136220.
                    ...(isMobile() ? toViewStyle({maxHeight: `${windowDimensions.windowHeight}px`, height: 'fit-content'}) : {}),
                    // The modal's animated wrapper stretches its child across the window, so the card centers itself.
                    ...(shouldShowBottomDockedModalAsCard ? {maxWidth: variables.wideMobileBottomDockedModalMaxWidth, alignSelf: 'center'} : {}),
                };

                if (shouldUseModalPaddingStyle) {
                    modalContainerStyle.paddingTop = variables.componentBorderRadiusLarge;

                    if (!enableEdgeToEdgeBottomSafeAreaPadding) {
                        modalContainerStyle.paddingBottom = variables.componentBorderRadiusLarge;
                    }
                }

                shouldAddBottomSafeAreaPadding = !enableEdgeToEdgeBottomSafeAreaPadding && !safeAreaOptions?.shouldDisableBottomSafeAreaPadding;
                shouldAddTopSafeAreaMargin = !!safeAreaOptions?.modalOverlapsWithTopSafeArea;
                shouldAddSideSafeAreaPadding = !shouldShowBottomDockedModalAsCard;
                swipeDirection = undefined;
                animationIn = 'slideInUp';
                animationOut = 'slideOutDown';
                break;
            case CONST.MODAL.MODAL_TYPE.POPOVER:
                modalStyle = {
                    ...modalStyle,
                    ...popoverAnchorPosition,
                    position: 'absolute',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    zIndex: shouldDisplayBelowModals ? variables.modalLowestZIndex : variables.popoverZIndex,
                };
                modalContainerStyle = {
                    borderRadius: variables.componentBorderRadiusLarge,
                    borderWidth: 1,
                    borderColor: theme.border,
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxShadow: theme.shadow,
                };

                hideBackdrop = true;
                swipeDirection = undefined;
                animationIn = 'fadeIn';
                animationOut = 'fadeOut';
                break;
            case CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED: {
                // Border-box card inset on every side. Both terms must match RightModalNavigator's frame or the two cards sit 2px apart and their borders read as one doubled line.
                // The box spans the card plus its margin on both sides.
                const rightDockedBoxExtraWidth = RHP_FLOATING_CARD_INSET + variables.rhpFloatingCardMargin;
                let rightDockedBoxStyle: ViewStyle;
                if (isSmallScreenWidth) {
                    rightDockedBoxStyle = {marginLeft: 0, width: '100%'};
                } else if (stackedResizableRHPWidth === undefined) {
                    const rightDockedBoxWidth = variables.rhpWidth + rightDockedBoxExtraWidth;
                    rightDockedBoxStyle = {marginLeft: windowWidth - rightDockedBoxWidth, width: rightDockedBoxWidth};
                } else {
                    // A fixed marginLeft would go stale while the width changes mid-drag, so the auto margin keeps the box flush right.
                    rightDockedBoxStyle = {marginLeft: 'auto', width: getSingleRHPWidthStyleValue(stackedResizableRHPWidth, rightDockedBoxExtraWidth)};
                }
                modalStyle = {
                    ...modalStyle,
                    ...rightDockedBoxStyle,
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    height: '100%',
                    zIndex: variables.modalRightDockedZIndex,
                };
                modalContainerStyle = isSmallScreenWidth
                    ? {
                          width: '100%',
                          height: '100%',
                          overflow: 'hidden',
                      }
                    : {
                          flex: 1,
                          // Per-edge insets on purpose. getModalPaddingStyles reads and rewrites marginTop/marginBottom, so a `margin` shorthand leaves both undefined and the card gets 0 top/bottom margin.
                          marginTop: variables.rhpFloatingCardMargin,
                          marginBottom: variables.rhpFloatingCardMargin,
                          marginLeft: variables.rhpFloatingCardMargin,
                          marginRight: variables.rhpFloatingCardMargin,
                          borderRadius: variables.componentBorderRadiusLarge,
                          borderWidth: variables.rhpFloatingCardBorderWidth,
                          borderColor: theme.border,
                          // The RHP frame under a stacked modal already casts the shadow.
                          boxShadow: isStackedOnRHP ? undefined : theme.shadow,
                          overflow: 'hidden',
                      };

                animationIn = 'slideInRight';
                animationOut = 'slideOutRight';

                swipeDirection = undefined;
                shouldAddBottomSafeAreaPadding = !enableEdgeToEdgeBottomSafeAreaPadding;
                shouldAddTopSafeAreaPadding = true;
                break;
            }
            default:
                modalStyle = {height: '100%'};
                modalContainerStyle = {};
                swipeDirection = 'down';
                animationIn = 'slideInUp';
                animationOut = 'slideOutDown';
        }

        modalContainerStyle = {...modalContainerStyle, ...innerContainerStyle};

        return {
            modalStyle,
            modalContainerStyle,
            swipeDirection,
            animationIn,
            animationOut,
            hideBackdrop,
            shouldAddTopSafeAreaMargin,
            shouldAddBottomSafeAreaMargin,
            shouldAddBottomSafeAreaPadding,
            shouldAddTopSafeAreaPadding,
            shouldAddSideSafeAreaPadding,
        };
    },
});

export default createModalStyleUtils;
