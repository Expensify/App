import HiddenAccessibilityDescription from '@components/HiddenAccessibilityDescription';
import Hoverable from '@components/Hoverable';
import useIsCompactPopover from '@components/MenuItem/hooks/useIsCompactPopover';
import useRemoveNonInteractiveClickHandler from '@components/MenuItem/hooks/useRemoveNonInteractiveClickHandler';
import isKeyboardActivatedClick from '@components/MenuItem/isKeyboardActivatedClick';
import MenuItemAccessibilityContext, {useMenuItemAccessibility} from '@components/MenuItem/MenuItemAccessibilityContext';
import {MenuItemCardContext, MenuItemConfigContext, MenuItemGroupContext, MenuItemInteractionContext} from '@components/MenuItem/MenuItemContext';
import MenuItemSecondaryInteractionContext, {useMenuItemSecondaryInteractionRegistry} from '@components/MenuItem/MenuItemSecondaryInteractionContext';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';
import type Text from '@components/Text';

import useCopyableTextRowPress from '@hooks/useCopyableTextRowPress';
import useRecordableRowAccessibility from '@hooks/useRecordableRowAccessibility';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import ControlSelection from '@libs/ControlSelection';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import getButtonState from '@libs/getButtonState';
import getPlatform from '@libs/getPlatform';
import mergeRefs from '@libs/mergeRefs';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import type {PressEvent, WebElement} from '@src/types/utils/PlatformTypes';
import type {WithSentryLabelWhenPressable} from '@src/types/utils/SentryLabel';
import type WithTestID from '@src/types/utils/TestID';

import type {ComponentRef, PropsWithChildren, Ref} from 'react';
import type {AccessibilityState, GestureResponderEvent, Role, StyleProp, ViewStyle} from 'react-native';

import React, {useContext, useRef} from 'react';
import {View} from 'react-native';

type MenuItemRootProps = PropsWithChildren &
    WithSentryLabelWhenPressable &
    WithTestID &
    ForwardedFSClassProps & {
        /** Function to fire when the row is pressed */
        onPress?: (event: PressEvent) => void | Promise<void>;

        /** Renders the row as a link to this route on web, so it can be opened in a new tab */
        linkRoute?: Route;

        isDisabled?: boolean;

        isCompact?: boolean;

        /** Keeps the active row highlighted while a drag or keyboard interaction owns focus */
        isFocused?: boolean;

        /**
         * Pre-computed accessibility label. When provided, `Root` uses it instead of deriving the label
         * from the text leaves. Announcements such as "opens in a new tab" are still appended.
         * Presets that know their text statically should pass it.
         */
        accessibilityLabel?: string;

        /**
         * Styles layered on top of the row's own, e.g. to give it a bordered container. Applied
         * before the hover/press background so the row keeps its interaction feedback.
         */
        style?: StyleProp<ViewStyle>;

        /** Whether explicitly marked child text can start native browser text selection */
        shouldAllowTextSelection?: boolean;

        /** Accessibility state for the row, e.g. `{expanded}`. Lands on the pressable, which is what a screen reader focuses. */
        accessibilityState?: AccessibilityState;

        /** Called when the row gets keyboard focus, e.g. to keep a list's focused index in step with Tab */
        onFocus?: () => void;

        /** Called when the row loses keyboard focus */
        onBlur?: () => void;

        /** The row's role, e.g. a tab. Only the default button role turns into a link when the row has a `linkRoute`. */
        role?: Role;

        /**
         * Whether hover is tracked with native DOM events, for a row that opens a popover over itself,
         * since a portalled popover can otherwise leave the row stuck hovered (web only)
         */
        shouldUseNativeHoverEvents?: boolean;

        /**
         * Whether the row is one element for screen readers. Turn it off for a row without `onPress` whose
         * buttons must stay reachable, since an accessible parent hides its children on iOS.
         */
        shouldBeAccessible?: boolean;

        /** The pressable row, for a caller that moves focus to it */
        ref?: Ref<ComponentRef<typeof View>>;
    };

function MenuItemRoot({
    children,
    onPress,
    linkRoute,
    isDisabled = false,
    isCompact = false,
    isFocused = false,
    sentryLabel,
    testID,
    accessibilityLabel,
    style,
    shouldAllowTextSelection = false,
    accessibilityState,
    onFocus,
    onBlur,
    role = CONST.ROLE.BUTTON,
    shouldUseNativeHoverEvents = false,
    shouldBeAccessible = true,
    ref,
    forwardedFSClass,
}: MenuItemRootProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const pressableRef = useRef<ComponentRef<typeof View>>(null);
    const isCompactPopover = useIsCompactPopover();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isInteractive = !!onPress;
    const group = useContext(MenuItemGroupContext);
    const isOnCard = useContext(MenuItemCardContext);
    const rowLinkRoute = isInteractive ? linkRoute : undefined;
    const rowRole = rowLinkRoute && !isDisabled && role === CONST.ROLE.BUTTON ? CONST.ROLE.LINK : role;
    const shouldEnableTextSelection = shouldAllowTextSelection && getPlatform() === CONST.PLATFORM.WEB;
    const {
        didTouchStartOnCopyableText,
        handleCopyableTextRowPressIn,
        isPressStartOnCopyableText,
        markMouseDownOnCopyableText,
        markTouchStartOnCopyableText,
        shouldSuppressCopyableTextRowLongPress,
        shouldSuppressCopyableTextRowPress,
    } = useCopyableTextRowPress({shouldTrackTouchStart: true});

    const {label: rowLabel, announcements, shownAnnouncements, contextMenuHint, fsClass: rowFSClass, registries: accessibilityRegistries} = useMenuItemAccessibility(accessibilityLabel);
    const pressableFSClass = forwardedFSClass === CONST.FULLSTORY.CLASS.MASK ? forwardedFSClass : rowFSClass;
    const rowAccessibility = useRecordableRowAccessibility({label: rowLabel, announcements, shownAnnouncements, contextMenuHint, fsClass: pressableFSClass});
    const {interaction: secondaryInteraction, register: registerSecondaryInteraction} = useMenuItemSecondaryInteractionRegistry();
    const registeredSecondaryInteraction = secondaryInteraction?.handler;

    useRemoveNonInteractiveClickHandler(pressableRef, isInteractive);

    const onPressAction = (event: PressEvent | undefined) => {
        if (isDisabled || !isInteractive) {
            return;
        }

        if (shouldSuppressCopyableTextRowPress(shouldEnableTextSelection)) {
            return;
        }

        // Prevent clicked menu items from retaining an unwanted focus outline on web, especially in Safari.
        // Keyboard users need the focus to stay on a linked row they activate with Enter.
        if (event?.type === 'click' && !isKeyboardActivatedClick(event) && typeof HTMLElement !== 'undefined' && event.currentTarget instanceof HTMLElement) {
            event.currentTarget.blur();
        }

        if (!onPress || !event) {
            return;
        }
        onPress?.(event);
    };

    // Left undefined when no sub-component wants it, so the web keeps its native context menu on a plain row
    const onSecondaryInteractionAction = registeredSecondaryInteraction
        ? (event: GestureResponderEvent | MouseEvent) => {
              if (shouldEnableTextSelection && (shouldSuppressCopyableTextRowLongPress() || isPressStartOnCopyableText(event))) {
                  return;
              }
              registeredSecondaryInteraction(event, pressableRef.current);
          }
        : undefined;

    // A read-only row has no label of its own, so it takes the label of the sub-component that handles its long press,
    // e.g. `MenuItem.Copy`.
    const secondaryProps = secondaryInteraction
        ? {
              // RN Web prevents the native context menu whenever an onLongPress handler is attached.
              // Reset on the next pointer start, since press-out can precede the browser's selection menu.
              onSecondaryInteraction: shouldEnableTextSelection && didTouchStartOnCopyableText ? undefined : onSecondaryInteractionAction,
              sentryLabel: sentryLabel ?? secondaryInteraction.sentryLabel,
          }
        : {};
    const pressProps = onPress ? {onPress: onPressAction, sentryLabel} : {};

    return (
        <MenuItemConfigContext.Provider value={{isDisabled, isInteractive, isCompact, isFocused, shouldAllowTextSelection: shouldEnableTextSelection}}>
            <Hoverable shouldUseNativeHoverEvents={shouldUseNativeHoverEvents}>
                {(isRowHovered) => {
                    const isHovered = group?.isHovered ?? isRowHovered;
                    return (
                        <PressableWithSecondaryInteraction
                            onMouseDown={(event) => {
                                markMouseDownOnCopyableText(event?.target, shouldEnableTextSelection);
                            }}
                            onTouchStart={(event) => {
                                markTouchStartOnCopyableText(event, shouldEnableTextSelection && isPressStartOnCopyableText(event));
                            }}
                            shouldAllowTextSelection={shouldEnableTextSelection}
                            preventDefaultContextMenu={(event) => !shouldEnableTextSelection || !isPressStartOnCopyableText(event)}
                            onPressIn={() => {
                                handleCopyableTextRowPressIn({
                                    shouldEnableTextSelection,
                                    shouldBlockSelection: !!onSecondaryInteractionAction && shouldUseNarrowLayout && canUseTouchScreen(),
                                });
                                if (isInteractive && !isDisabled) {
                                    group?.setIsPressed(true);
                                }
                            }}
                            onPressOut={() => {
                                ControlSelection.unblock();
                                group?.setIsPressed(false);
                            }}
                            {...secondaryProps}
                            {...pressProps}
                            activeOpacity={!isInteractive ? 1 : variables.pressDimValue}
                            opacityAnimationDuration={variables.instantAnimationDuration}
                            style={({pressed}) => {
                                // On a card the pressed color matches the card, so the row keeps its background and the press dims it instead
                                const isPressedBackground = pressed && !isOnCard;
                                return [
                                    styles.popoverMenuItem,
                                    !isInteractive && styles.cursorDefault,
                                    isCompact && styles.alignItemsCenter,
                                    isCompact && styles.optionRowCompact,
                                    isCompactPopover && styles.compactPopoverMenuItemBase,
                                    style,
                                    // Inside a group the group paints the background, so the row and the content next to it match
                                    !group &&
                                        StyleUtils.getButtonBackgroundColorStyle(
                                            getButtonState({isActive: isFocused || isHovered, isPressed: isPressedBackground, isDisabled, isInteractive}),
                                            true,
                                        ),
                                    isDisabled && styles.buttonOpacityDisabled,
                                    !group && isHovered && isInteractive && !isFocused && !isPressedBackground && styles.hoveredComponentBG,
                                ] as StyleProp<ViewStyle>;
                            }}
                            disabled={isDisabled}
                            ref={mergeRefs<WebElement<HTMLDivElement> | ComponentRef<typeof View> | ComponentRef<typeof Text> | undefined>(pressableRef, ref)}
                            role={isInteractive ? rowRole : undefined}
                            onFocus={onFocus}
                            onBlur={onBlur}
                            linkRoute={rowLinkRoute}
                            accessibilityLabel={rowAccessibility.accessibilityLabel}
                            accessibilityHint={rowAccessibility.accessibilityHint}
                            aria-describedby={rowAccessibility.accessibilityDescribedBy}
                            accessibilityState={accessibilityState}
                            // Masked leaves report themselves after the first render, so a preset that names the row up front passes its mask here
                            forwardedFSClass={pressableFSClass}
                            accessible={shouldBeAccessible}
                            tabIndex={isInteractive ? 0 : -1}
                            testID={testID}
                        >
                            {({pressed}) => (
                                <MenuItemAccessibilityContext.Provider value={accessibilityRegistries}>
                                    <MenuItemSecondaryInteractionContext.Provider value={registerSecondaryInteraction}>
                                        <MenuItemInteractionContext.Provider
                                            value={{
                                                isHovered,
                                                isPressed: pressed,
                                            }}
                                        >
                                            <View style={styles.flex1}>{children}</View>
                                            <HiddenAccessibilityDescription
                                                description={rowAccessibility.description}
                                                nativeID={rowAccessibility.descriptionID}
                                            />
                                        </MenuItemInteractionContext.Provider>
                                    </MenuItemSecondaryInteractionContext.Provider>
                                </MenuItemAccessibilityContext.Provider>
                            )}
                        </PressableWithSecondaryInteraction>
                    );
                }}
            </Hoverable>
        </MenuItemConfigContext.Provider>
    );
}

export default MenuItemRoot;
export type {MenuItemRootProps};
