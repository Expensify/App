import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {SortOrder} from './types';

type SearchTableHeaderColumnProps = WithRequiredSentryLabel & {
    text: string;
    icon?: IconAsset;

    /** Names an icon-only heading for screen readers. */
    iconLabel?: string;
    isActive: boolean;
    sortOrder: SortOrder;
    isSortable?: boolean;
    containerStyle?: StyleProp<ViewStyle>;

    /** Styles for the inner content row. Put padding/borders here, not on the container, so flex columns stay aligned. */
    innerContainerStyle?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
    onPress: (order: SortOrder) => void;

    /** Rendered after the label and outside the sort button, so a resize handle doesn't trigger sorting. */
    children?: React.ReactNode;
};

type SortableHeaderLabelProps = Pick<SearchTableHeaderColumnProps, 'text' | 'icon' | 'iconLabel' | 'isActive' | 'sortOrder' | 'innerContainerStyle' | 'textStyle'>;

/** A heading's icon and text, with the sort direction when the table is sorted by its column. */
function SortableHeaderLabel({text, icon, iconLabel, isActive, sortOrder, innerContainerStyle, textStyle}: SortableHeaderLabelProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowDownLong', 'ArrowUpLong']);
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, innerContainerStyle]}>
            {!!icon && (
                <Icon
                    src={icon}
                    fill={theme.icon}
                    height={variables.iconSizeSmall}
                    width={variables.iconSizeSmall}
                    accessibilityLabel={text ? undefined : iconLabel}
                />
            )}
            {!!text && (
                <Text
                    numberOfLines={1}
                    style={[styles.textMicroSupporting, isActive && styles.searchTableHeaderActive, textStyle]}
                >
                    {text}
                </Text>
            )}
            {isActive && (
                <Icon
                    src={sortOrder === CONST.SEARCH.SORT_ORDER.ASC ? icons.ArrowUpLong : icons.ArrowDownLong}
                    fill={theme.icon}
                    height={variables.iconSizeExtraSmall}
                    width={variables.iconSizeExtraSmall}
                />
            )}
        </View>
    );
}

export default function SortableHeaderText({
    text,
    icon,
    iconLabel,
    sortOrder,
    isActive,
    textStyle,
    containerStyle,
    innerContainerStyle,
    isSortable = true,
    onPress,
    sentryLabel,
    children,
}: SearchTableHeaderColumnProps) {
    if (!isSortable) {
        return (
            // A sortable heading is a pressable, which is already left out of copied selections. This one is plain text,
            // so it needs the marker itself, or a selection that crosses the table header would copy its label.
            <View
                style={containerStyle}
                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
            >
                <SortableHeaderLabel
                    text={text}
                    icon={icon}
                    iconLabel={iconLabel}
                    isActive={false}
                    sortOrder={sortOrder}
                    innerContainerStyle={innerContainerStyle}
                    textStyle={textStyle}
                />
                {children}
            </View>
        );
    }

    const nextSortOrder = isActive && sortOrder === CONST.SEARCH.SORT_ORDER.DESC ? CONST.SEARCH.SORT_ORDER.ASC : CONST.SEARCH.SORT_ORDER.DESC;

    return (
        <View style={containerStyle}>
            <PressableWithFeedback
                onPress={() => onPress(nextSortOrder)}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={!text && iconLabel ? iconLabel : text}
                accessible
                sentryLabel={sentryLabel}
            >
                <SortableHeaderLabel
                    text={text}
                    icon={icon}
                    iconLabel={iconLabel}
                    isActive={isActive}
                    sortOrder={sortOrder}
                    innerContainerStyle={innerContainerStyle}
                    textStyle={textStyle}
                />
            </PressableWithFeedback>
            {children}
        </View>
    );
}

export {SortableHeaderLabel};
export type {SortableHeaderLabelProps};
