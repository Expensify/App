import Icon from '@components/Icon';
import getTabIconFill from '@components/Navigation/NavigationTabBar/getTabIconFill';
import {getCollapseFadeStyle} from '@components/Navigation/SearchSidebarCollapseStore';
import {PressableWithFeedback} from '@components/Pressable';
import type {PressableRef} from '@components/Pressable/GenericPressable/types';
import Text from '@components/Text';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ColorValue, Role} from 'react-native';

import React from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

type FlatNavItemProps = {
    /** Lets the row be measured, e.g. to anchor a popover it opens */
    ref?: PressableRef;

    /** Translated row label */
    label: string;

    icon?: IconAsset;

    /** Draws what goes in place of the icon, e.g. the account avatar. Gets the row's current background, undefined when the row shows the bar's own. */
    renderLeftElement?: (rowState: {backgroundColor: ColorValue | undefined}) => React.ReactNode;

    /** Drawn after the label, at the row's end, such as a badge */
    children?: React.ReactNode;

    isSelected: boolean;

    /** Role of the row, a tab unless it does something else, like opening a popover */
    role?: Role;

    /**
     * Whether the popover the row opens is showing, or for a tab, whether its subnav is listed under it. Leave it out for a row that
     * has neither, so screen readers do not announce it as collapsed.
     */
    isExpanded?: boolean;

    /** Whether the row keeps only its icon, so the bar can narrow to an icon rail */
    isCollapsed?: boolean;

    /** Draws the row taller than the destination rows, as the Account row is */
    isTall?: boolean;

    /** Dot drawn on the icon when the destination needs the user's attention */
    statusIndicatorColor?: string;

    /** Spoken name of the row, defaults to label */
    accessibilityLabel?: string;

    sentryLabel: SentryLabel;

    onPress: () => void | Promise<void>;

    /** Route of the destination, so the row can be opened in a new browser tab */
    linkRoute?: Route;

    /** Called when the pointer moves onto the row */
    onHoverIn?: () => void;

    /** Called when the pointer leaves the row */
    onHoverOut?: () => void;
};

/** Full-width row of the flat navigation bar: an icon or avatar, then the destination's label. */
function FlatNavItem({
    ref,
    label,
    icon,
    renderLeftElement,
    children,
    isSelected,
    role = CONST.ROLE.TAB,
    isExpanded,
    isCollapsed = false,
    isTall = false,
    statusIndicatorColor,
    accessibilityLabel,
    sentryLabel,
    onPress,
    linkRoute,
    onHoverIn,
    onHoverOut,
}: FlatNavItemProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();

    const getRowBackgroundStyle = (isHovered: boolean) => {
        if (isSelected) {
            return styles.hoveredComponentBG;
        }
        return isHovered ? styles.highlightBG : undefined;
    };

    // The label stays mounted and fades, rather than disappearing the moment the bar starts narrowing.
    const collapseFadeStyle = getCollapseFadeStyle(isCollapsed);

    // A tab expands into its subnav in place and stays a tab, so it keeps its selected state and opens no popup. Any other row
    // that expands opens a popover.
    const isPopoverTrigger = role !== CONST.ROLE.TAB && isExpanded !== undefined;

    return (
        <PressableWithFeedback
            ref={ref}
            onPress={onPress}
            linkRoute={linkRoute}
            role={role}
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityHasPopup={isPopoverTrigger ? 'dialog' : undefined}
            accessibilityState={isPopoverTrigger ? {expanded: isExpanded} : {selected: isSelected, expanded: isExpanded}}
            sentryLabel={sentryLabel}
            onHoverIn={onHoverIn}
            onHoverOut={onHoverOut}
            style={({hovered}) => [styles.flatNavigationBarItem, isTall && styles.flatNavigationBarAccountItem, getRowBackgroundStyle(hovered)]}
        >
            {({hovered}) => {
                const rowBackgroundColor = getRowBackgroundStyle(hovered)?.backgroundColor;
                return (
                    <>
                        {!!icon && (
                            <View>
                                <Icon
                                    src={icon}
                                    fill={getTabIconFill(isSelected, hovered, theme)}
                                    width={variables.iconSizeNormal}
                                    height={variables.iconSizeNormal}
                                />
                                {!!statusIndicatorColor && (
                                    <View
                                        testID="FlatNavItemStatusIndicator"
                                        style={[
                                            styles.navigationTabBarStatusIndicator,
                                            styles.statusIndicatorColor(statusIndicatorColor),
                                            // The dot's stroke reads as a gap cut out of the row, so it takes the row's background.
                                            !!rowBackgroundColor && StyleUtils.getBorderColorStyle(rowBackgroundColor),
                                        ]}
                                    />
                                )}
                            </View>
                        )}
                        {renderLeftElement?.({backgroundColor: rowBackgroundColor})}
                        <Animated.View style={[styles.flex1, collapseFadeStyle]}>
                            <Text
                                variant={isSelected ? 'textStrong' : 'text'}
                                color={isSelected || hovered ? theme.text : theme.textSupporting}
                                numberOfLines={1}
                            >
                                {label}
                            </Text>
                        </Animated.View>
                        {children}
                    </>
                );
            }}
        </PressableWithFeedback>
    );
}

export default FlatNavItem;
export type {FlatNavItemProps};
