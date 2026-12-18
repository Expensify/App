import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useSyncFocus from '@hooks/useSyncFocus';
import useThemeStyles from '@hooks/useThemeStyles';
import useThrottledPress from '@hooks/useThrottledPress';
import useWindowDimensions from '@hooks/useWindowDimensions';

import getButtonState from '@libs/getButtonState';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef} from 'react';
import type {GestureResponderEvent, StyleProp, View, ViewStyle} from 'react-native';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useRef} from 'react';

import BaseMiniContextMenuItem from './BaseMiniContextMenuItem';
import Icon from './Icon';
import MenuItem from './MenuItem';

type ContextMenuItemProps = WithRequiredSentryLabel & {
    icon: IconAsset;
    text: string;

    /** Icon to show when interaction was successful */
    successIcon?: IconAsset;

    /** Text to show when interaction was successful */
    successText?: string;

    /** Whether to show the mini menu */
    isMini?: boolean;

    /** False or a rejected promise leaves the item available for retry. */
    onPress: (event?: GestureResponderEvent | MouseEvent | KeyboardEvent) => boolean | void | Promise<boolean | void>;

    /** A description text to show under the title */
    description?: string;

    /** The action accept for anonymous user or not */
    isAnonymousAction?: boolean;

    isFocused?: boolean;
    shouldLimitWidth?: boolean;

    /** Styles to apply to MenuItem wrapper */
    wrapperStyle?: StyleProp<ViewStyle>;

    shouldPreventDefaultFocusOnPress?: boolean;

    /** The ref of mini context menu item */
    buttonRef?: React.RefObject<ComponentRef<typeof View> | null>;

    onFocus?: () => void;

    /** Handles what to do when the item loose focus */
    onBlur?: () => void;

    disabled?: boolean;
    shouldShowLoadingSpinnerIcon?: boolean;
};

function ContextMenuItem({
    onPress,
    successIcon,
    successText = '',
    icon,
    text,
    isMini = false,
    description = '',
    isAnonymousAction = false,
    isFocused = false,
    shouldLimitWidth = true,
    wrapperStyle,
    shouldPreventDefaultFocusOnPress = true,
    buttonRef = {current: null},
    onFocus = () => {},
    onBlur = () => {},
    disabled = false,
    shouldShowLoadingSpinnerIcon = false,
    sentryLabel,
}: ContextMenuItemProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {windowWidth} = useWindowDimensions();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const rowRef = useRef<ComponentRef<typeof View>>(null);
    // Menu actions retain asynchronous completion, including callbacks returning void.
    const [isThrottledButtonActive, triggerPressAndUpdateSuccess] = useThrottledPress(
        async (event?: GestureResponderEvent | MouseEvent | KeyboardEvent) => onPress(event),
        !!(successIcon || successText),
    );

    const itemIcon = !isThrottledButtonActive && successIcon ? successIcon : icon;
    const itemText = !isThrottledButtonActive && successText ? successText : text;

    // Keyboard focus follows the item the arrow keys highlight, as FocusableMenuItem did
    useSyncFocus(rowRef, isFocused);

    // While the success text shows, the row can't be pressed again, so it has no press handler.
    const pressProps = isThrottledButtonActive
        ? {
              onPress: isAnonymousAction ? triggerPressAndUpdateSuccess : callIfAuthenticated(triggerPressAndUpdateSuccess, session),
              sentryLabel,
          }
        : {sentryLabel};

    return isMini ? (
        <BaseMiniContextMenuItem
            ref={buttonRef}
            tooltipText={itemText}
            onPress={(event?: GestureResponderEvent | MouseEvent | KeyboardEvent) => {
                triggerPressAndUpdateSuccess(event);
            }}
            isDelayButtonStateComplete={!isThrottledButtonActive}
            shouldPreventDefaultFocusOnPress={shouldPreventDefaultFocusOnPress}
            sentryLabel={sentryLabel}
        >
            {({hovered, pressed}) => (
                <Icon
                    size={CONST.ICON_SIZE.SMALL}
                    src={itemIcon}
                    fill={StyleUtils.getIconFillColor({buttonState: getButtonState({isActive: hovered, isPressed: pressed, isComplete: !isThrottledButtonActive})})}
                />
            )}
        </BaseMiniContextMenuItem>
    ) : (
        <MenuItem.Root
            {...pressProps}
            ref={rowRef}
            isFocused={isFocused}
            isDisabled={disabled}
            onFocus={onFocus}
            onBlur={onBlur}
            style={[styles.pr8, wrapperStyle, shouldLimitWidth && StyleUtils.getContextMenuItemStyles(windowWidth)]}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    {shouldShowLoadingSpinnerIcon ? (
                        <MenuItem.Spinner />
                    ) : (
                        <MenuItem.Icon
                            src={itemIcon}
                            isComplete={!isThrottledButtonActive}
                        />
                    )}
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{itemText}</MenuItem.Title>
                    {!!description && <MenuItem.Description>{description}</MenuItem.Description>}
                </MenuItem.Content>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

export default ContextMenuItem;
