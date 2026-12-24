import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';
import useWindowHeightWhileTyping from '@hooks/useWindowHeightWhileTyping';

import React from 'react';
import {View} from 'react-native';

import {useListFilterHeightContext} from './ListFilterHeightContext';

type ListFilterWrapperProps = {
    children: React.ReactNode;
    itemCount: number;
    itemHeight?: number;
    hasTitle?: boolean;
    hasHeader?: boolean;
    isSearchable?: boolean;
    isNegatable?: boolean;
    extraHeight?: number;
    shouldUseFixedPopoverHeight?: boolean;
};

function ListFilterView({children, itemCount, itemHeight, hasTitle = true, hasHeader, isSearchable, isNegatable, extraHeight, shouldUseFixedPopoverHeight}: ListFilterWrapperProps) {
    const styles = useThemeStyles();
    const {windowHeight: currentWindowHeight} = useWindowDimensions();
    // Matches the height `FilterPopupButton` holds for the sheet, so the list never outgrows it
    const windowHeight = useWindowHeightWhileTyping(currentWindowHeight);
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const heightItemCount = shouldUseFixedPopoverHeight ? Number.MAX_SAFE_INTEGER : itemCount || 1;

    return (
        <View
            style={[
                styles.flexShrink1,
                styles.getSelectionListPopoverHeight({
                    itemCount: heightItemCount,
                    itemHeight,
                    windowHeight,
                    isInLandscapeMode,
                    hasTitle: hasTitle && !hasHeader && isSmallScreenWidth,
                    hasHeader,
                    isSearchable,
                    isNegatable,
                    extraHeight,
                    // On wide layouts the popover limits its own height and this view shrinks to fit it, so the list only asks for the height of its content
                    maxHeight: isSmallScreenWidth ? undefined : windowHeight,
                }),
            ]}
        >
            {children}
        </View>
    );
}

function ListFilterWrapper({children, ...props}: ListFilterWrapperProps) {
    const shouldApplyPopoverHeight = useListFilterHeightContext();

    if (!shouldApplyPopoverHeight) {
        return children;
    }

    return <ListFilterView {...props}>{children}</ListFilterView>;
}

export default ListFilterWrapper;
