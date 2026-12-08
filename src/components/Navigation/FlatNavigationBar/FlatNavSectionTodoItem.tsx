/**
 * Row of a section that holds to-do searches, such as Reports. It reads the counts itself, so a count change re-renders
 * this row only, and never the bar or the other sections.
 */
import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';
import {getCollapseFadeStyle} from '@components/Navigation/SearchSidebarCollapseStore';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import {getFlatNavSectionBadgeText} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSection} from '@libs/Navigation/FlatNav/types';

import React from 'react';
import Animated from 'react-native-reanimated';

import type {FlatNavItemProps} from './FlatNavItem';

import FlatNavItem from './FlatNavItem';
import FlatNavSubnavItem from './FlatNavSubnavItem';
import {useFlatNavTodoCounts} from './FlatNavTodoCountsContext';

type FlatNavSectionTodoItemProps = Omit<FlatNavItemProps, 'rightElement' | 'statusIndicatorColor' | 'accessibilityLabel'> & {
    section: FlatNavSection;

    /** Whether the section's subnav is on screen, where each item shows its own badge */
    isSubnavListed: boolean;
};

/**
 * Shows the sum of the section's to-dos while its items are not listed. The icon rail has no room for the badge, so it
 * shows a dot instead, also on the selected section, whose subnav the rail never lists.
 */
function FlatNavSectionTodoItem({section, isSubnavListed, isCollapsed = false, label, ...itemProps}: FlatNavSectionTodoItemProps) {
    const theme = useTheme();
    const {translate} = useLocalize();
    const counts = useFlatNavTodoCounts();

    const badgeText = counts ? getFlatNavSectionBadgeText(section, counts, true) : undefined;
    const hasHiddenTodos = !!badgeText && !isSubnavListed;

    return (
        <FlatNavItem
            {...itemProps}
            label={label}
            isCollapsed={isCollapsed}
            statusIndicatorColor={hasHiddenTodos && isCollapsed ? theme.iconSuccessFill : undefined}
            accessibilityLabel={getTabAccessibilityLabel(label, hasHiddenTodos, translate)}
            rightElement={
                hasHiddenTodos ? (
                    // The badge fades with the label, so it never overflows the rail while the bar narrows.
                    <Animated.View style={getCollapseFadeStyle(isCollapsed)}>
                        <FlatNavSubnavItem.Badge text={badgeText} />
                    </Animated.View>
                ) : undefined
            }
        />
    );
}

export default FlatNavSectionTodoItem;
