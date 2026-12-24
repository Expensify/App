import Icon from '@components/Icon';
import type {PressableRef} from '@components/Pressable/GenericPressable/types';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Tooltip from '@components/Tooltip';

import useThemeStyles from '@hooks/useThemeStyles';

import mergeRefs from '@libs/mergeRefs';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent} from '@src/types/utils/PlatformTypes';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, Ref} from 'react';
import type {StyleProp, View, ViewStyle} from 'react-native';

import React from 'react';

type IconButtonProps = {
    src: IconAsset;
    onPress?: (event?: PressEvent) => void | Promise<void>;
    fill?: string;
    tooltipText?: string;
    style?: StyleProp<ViewStyle>;
    hoverStyle?: StyleProp<ViewStyle>;
    small?: boolean;
    shouldForceRenderingTooltipBelow?: boolean;
    sentryLabel: SentryLabel;
    /** Forwarded to the underlying pressable so callers can use the button as a popover anchor. */
    ref?: PressableRef | Ref<ComponentRef<typeof View>>;
};

function IconButton({src, fill = 'white', onPress, style, hoverStyle, tooltipText = '', small = false, shouldForceRenderingTooltipBelow = false, sentryLabel, ref}: IconButtonProps) {
    const styles = useThemeStyles();
    return (
        <Tooltip
            text={tooltipText}
            shouldForceRenderingBelow={shouldForceRenderingTooltipBelow}
        >
            <PressableWithFeedback
                ref={mergeRefs(ref)}
                accessibilityLabel={tooltipText}
                onPress={onPress}
                style={[styles.videoIconButton, style]}
                hoverStyle={[styles.videoIconButtonHovered, hoverStyle]}
                role={CONST.ROLE.BUTTON}
                sentryLabel={sentryLabel}
            >
                <Icon
                    src={src}
                    fill={fill}
                    size={small ? CONST.ICON_SIZE.SMALL : undefined}
                />
            </PressableWithFeedback>
        </Tooltip>
    );
}

export default IconButton;
