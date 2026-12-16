/**
 * The pressable row of a menu item without hover tracking or a background of its own. Internal: `MenuItem.Root` adds both,
 * and `MenuItem.SharedBackgroundRoot` takes them from the `MenuItem.SharedBackground` around the row and the content under it.
 */
import HiddenAccessibilityDescription from '@components/HiddenAccessibilityDescription';
import useIsCompactPopover from '@components/MenuItem/hooks/useIsCompactPopover';
import useRemoveNonInteractiveClickHandler from '@components/MenuItem/hooks/useRemoveNonInteractiveClickHandler';
import isKeyboardActivatedClick from '@components/MenuItem/isKeyboardActivatedClick';
import MenuItemAccessibilityContext, {useMenuItemAccessibility} from '@components/MenuItem/MenuItemAccessibilityContext';
import {MenuItemConfigContext, MenuItemInteractionContext} from '@components/MenuItem/MenuItemContext';
import MenuItemSecondaryInteractionContext, {useMenuItemSecondaryInteractionRegistry} from '@components/MenuItem/MenuItemSecondaryInteractionContext';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';
import type Text from '@components/Text';

import useCopyableTextRowPress from '@hooks/useCopyableTextRowPress';
import useRecordableRowAccessibility from '@hooks/useRecordableRowAccessibility';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import ControlSelection from '@libs/ControlSelection';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import getPlatform from '@libs/getPlatform';
import mergeRefs from '@libs/mergeRefs';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import type {WithSentryLabelWhenPressable} from '@src/types/utils/SentryLabel';
import type WithTestID from '@src/types/utils/TestID';

import type {ComponentRef, PropsWithChildren, Ref} from 'react';
import type {AccessibilityState, GestureResponderEvent, StyleProp, ViewProps, ViewStyle} from 'react-native';

import React, {useRef} from 'react';
import {View} from 'react-native';

/** Props a row shares with `MenuItem.Root` */
type MenuItemRowBaseProps = PropsWithChildren &
    WithSentryLabelWhenPressable &
    WithTestID &
    ForwardedFSClassProps & {
        /** Function to fire when the row is pressed */
        onPress?: (event: GestureResponderEvent | KeyboardEvent) => void | Promise<void>;

        /** Renders the row as a link to this route on web, so it can be opened in a new tab */
        linkRoute?: Route;

        isDisabled?: boolean;

        isCompact?: boolean;

        /**
         * Pre-computed accessibility label. When provided, `Root` uses it instead of deriving the label
         * from the text leaves. Announcements such as "opens in a new tab" are still appended.
         * Presets that know their text statically should pass it.
         */
        accessibilityLabel?: string;

        /** Whether explicitly marked child text can start native browser text selection */
        shouldAllowTextSelection?: boolean;

        /** Accessibility state for the row, e.g. `{expanded}`. Lands on the pressable, which is what a screen reader focuses. */
        accessibilityState?: AccessibilityState;

        /**
         * Whether the row is one element for screen readers. Turn it off for a row without `onPress` whose
         * buttons must stay reachable, since an accessible parent hides its children on iOS.
         */
        accessible?: boolean;

        /** The pressable row, for a caller that moves focus to it */
        ref?: Ref<ComponentRef<typeof View>>;
    };

type MenuItemRootBaseProps = MenuItemRowBaseProps &
    Pick<ViewProps, 'onMouseEnter' | 'onMouseLeave'> & {
        /** Whether the element that paints the row's background is hovered: `MenuItem.Root` itself, or the `MenuItem.SharedBackground` around the row */
        isHovered: boolean;

        /** Receives the row's press, for a background painted outside the row */
        onPressChange?: (isPressed: boolean) => void;

        /** Styles layered on top of the row's own. A function gets the press state, e.g. to paint the pressed background. */
        style?: StyleProp<ViewStyle> | ((state: {pressed: boolean}) => StyleProp<ViewStyle>);
    };

function MenuItemRootBase({
    children,
    onPress,
    linkRoute,
    isDisabled = false,
    isCompact = false,
    sentryLabel,
    testID,
    accessibilityLabel,
    style,
    shouldAllowTextSelection = false,
    accessibilityState,
    accessible = true,
    ref,
    forwardedFSClass,
    onMouseEnter,
    onMouseLeave,
    isHovered,
    onPressChange,
}: MenuItemRootBaseProps) {
    const styles = useThemeStyles();
    const pressableRef = useRef<ComponentRef<typeof View>>(null);
    const isCompactPopover = useIsCompactPopover();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isInteractive = !!onPress;
    const rowLinkRoute = isInteractive ? linkRoute : undefined;
    const rowRole = rowLinkRoute && !isDisabled ? CONST.ROLE.LINK : CONST.ROLE.BUTTON;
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

    const onPressAction = (event: GestureResponderEvent | KeyboardEvent | undefined) => {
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
        <MenuItemConfigContext.Provider value={{isDisabled, isInteractive, isCompact, shouldAllowTextSelection: shouldEnableTextSelection}}>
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
                        onPressChange?.(true);
                    }
                }}
                onPressOut={() => {
                    ControlSelection.unblock();
                    onPressChange?.(false);
                }}
                onMouseEnter={onMouseEnter}
                onMouseLeave={onMouseLeave}
                {...secondaryProps}
                {...pressProps}
                activeOpacity={!isInteractive ? 1 : variables.pressDimValue}
                opacityAnimationDuration={variables.instantAnimationDuration}
                style={({pressed}) =>
                    [
                        styles.popoverMenuItem,
                        !isInteractive && styles.cursorDefault,
                        isCompact && styles.alignItemsCenter,
                        isCompact && styles.optionRowCompact,
                        isCompactPopover && styles.compactPopoverMenuItemBase,
                        typeof style === 'function' ? style({pressed}) : style,
                        isDisabled && styles.buttonOpacityDisabled,
                    ] as StyleProp<ViewStyle>
                }
                disabled={isDisabled}
                ref={mergeRefs<HTMLDivElement | ComponentRef<typeof View> | ComponentRef<typeof Text> | undefined>(pressableRef, ref)}
                role={isInteractive ? rowRole : undefined}
                linkRoute={rowLinkRoute}
                accessibilityLabel={rowAccessibility.accessibilityLabel}
                accessibilityHint={rowAccessibility.accessibilityHint}
                aria-describedby={rowAccessibility.accessibilityDescribedBy}
                accessibilityState={accessibilityState}
                // Masked leaves report themselves after the first render, so a preset that names the row up front passes its mask here
                forwardedFSClass={pressableFSClass}
                accessible={accessible}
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
        </MenuItemConfigContext.Provider>
    );
}

export default MenuItemRootBase;
export type {MenuItemRootBaseProps, MenuItemRowBaseProps};
