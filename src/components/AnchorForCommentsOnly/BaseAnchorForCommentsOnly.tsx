import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';
import Text from '@components/Text';
import Tooltip from '@components/Tooltip';

import useIsFSMasked from '@hooks/useIsFSMasked';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import {hideContextMenu, showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Text as RNText} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';
import {StyleSheet} from 'react-native';

import type {BaseAnchorForCommentsOnlyProps, LinkProps} from './types';

/*
 * This is a default anchor component for regular links.
 */
function BaseAnchorForCommentsOnly({
    onPressIn,
    onPressOut,
    href = '',
    rel = '',
    target = '',
    children = null,
    style,
    onPress,
    linkHasImage,
    wrapperStyle,
    isChildOfTaskTitle = false,
    ...rest
}: BaseAnchorForCommentsOnlyProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const linkRef = useRef<ComponentRef<typeof RNText>>(null);
    const flattenStyle = StyleSheet.flatten(style);
    const isScreenReaderActive = Accessibility.useScreenReaderStatus();

    useEffect(
        () => () => {
            hideContextMenu();
        },
        [],
    );

    const {shouldUseNarrowLayout} = useResponsiveLayout();

    const linkProps: LinkProps = {};
    if (onPress) {
        linkProps.onPress = onPress;
    } else {
        linkProps.href = href;
    }
    const defaultTextStyle = canUseTouchScreen() || shouldUseNarrowLayout ? {} : {...styles.userSelectText, ...styles.cursorPointer};
    const isEmail = Str.isValidEmail(href.replaceAll(/mailto:/gi, ''));
    const linkHref = !linkHasImage ? href : undefined;
    const isFocused = useIsFocused();
    // In a masked chat the URL stays out of the label and the tooltip, which renders outside the chat's mask
    const isLinkMasked = useIsFSMasked();

    return (
        <PressableWithSecondaryInteraction
            sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.LINK}
            inline
            suppressHighlighting
            style={[styles.cursorDefault, !!flattenStyle?.fontSize && StyleUtils.getFontSizeStyle(flattenStyle.fontSize)]}
            onSecondaryInteraction={(event) => {
                showContextMenu({
                    type: isEmail ? CONST.CONTEXT_MENU_TYPES.EMAIL : CONST.CONTEXT_MENU_TYPES.LINK,
                    event,
                    selection: href,
                    contextMenuAnchor: linkRef.current,
                });
            }}
            onPress={(event) => {
                if (!linkProps.onPress) {
                    return;
                }

                event?.preventDefault();
                linkProps.onPress();
            }}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            role={linkProps.onPress || !isChildOfTaskTitle ? CONST.ROLE.LINK : undefined}
            tabIndex={-1}
            accessibilityLabel={isLinkMasked ? '' : href}
            wrapperStyle={wrapperStyle}
        >
            <Tooltip
                text={isLinkMasked ? undefined : linkHref}
                isFocused={isFocused}
            >
                <Text
                    ref={linkRef}
                    style={StyleSheet.flatten([style, defaultTextStyle])}
                    role={CONST.ROLE.LINK}
                    tabIndex={0}
                    hrefAttrs={{
                        rel,
                        target: isEmail || !linkProps.href ? '_self' : target,
                    }}
                    href={linkHref}
                    onPress={
                        isChildOfTaskTitle && isScreenReaderActive && linkProps.onPress
                            ? (e) => {
                                  e?.stopPropagation();
                                  e?.preventDefault();
                                  linkProps.onPress?.();
                              }
                            : undefined
                    }
                    suppressHighlighting
                    sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.LINK}
                    // Add testID so it gets selected as an anchor tag by SelectionScraper
                    testID="a"
                    {...rest}
                >
                    {children}
                </Text>
            </Tooltip>
        </PressableWithSecondaryInteraction>
    );
}

export default BaseAnchorForCommentsOnly;
