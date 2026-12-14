/** The searches of one section, listed under its row in the flat navigation bar. */
import Accordion from '@components/Accordion';
import useSignedInLinkRoute from '@components/Navigation/NavigationTabBar/useSignedInLinkRoute';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSubnavItems, getFlatNavSubnavMarkerTop} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavItem} from '@libs/Navigation/FlatNav/types';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSearchTypeMenuItemSentryLabel} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

import FlatNavSavedSearchSubnavItem from './FlatNavSavedSearchSubnavItem';
import FlatNavSubnavItem from './FlatNavSubnavItem';
import FlatNavSubnavMarker from './FlatNavSubnavMarker';

const ROW_HEIGHTS = {
    item: variables.flatNavigationBarSubnavItemHeight,
    marker: variables.flatNavigationBarSubnavMarkerHeight,
};

type FlatNavSectionSubnavProps = {
    /** The searches to list, in render order */
    items: FlatNavItem[];

    /** Undefined when the current search has no row in the list, e.g. a deleted saved search */
    activeItemKey: SearchKey | undefined;

    /** Whether the list is open. It closes without unmounting, which lets it animate. */
    isVisible: boolean;

    onItemPress: (item: FlatNavItem) => void;
};

/** Lists a section's visible subnav items and positions the active row marker. */
function FlatNavSectionSubnav({items, activeItemKey, isVisible, onItemPress}: FlatNavSectionSubnavProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(isVisible);
    const {getItemRoute} = useFlatNavNavigation();
    const getSignedInLinkRoute = useSignedInLinkRoute();

    const subnavItems = getFlatNavSubnavItems(items, isOffline);

    return (
        <Accordion
            isExpanded={isAccordionExpanded}
            isToggleTriggered={shouldAnimateAccordionSection}
        >
            <View
                testID="FlatNavSubnav"
                pointerEvents={isVisible ? 'auto' : 'none'}
                accessibilityElementsHidden={!isVisible}
                aria-hidden={!isVisible}
                importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
            >
                {subnavItems.map((item) => {
                    const isSelected = item.key === activeItemKey;
                    const linkRoute = getSignedInLinkRoute(getItemRoute(item));
                    if (item.type === FLAT_NAV.ITEM_TYPE.SAVED_SEARCH) {
                        return (
                            <FlatNavSavedSearchSubnavItem
                                key={item.key}
                                item={item}
                                isSelected={isSelected}
                                onPress={onItemPress}
                                linkRoute={linkRoute}
                            />
                        );
                    }
                    return (
                        <FlatNavSubnavItem key={item.key}>
                            <FlatNavSubnavItem.Link
                                label={translate(item.translationPath)}
                                isSelected={isSelected}
                                sentryLabel={getSearchTypeMenuItemSentryLabel(item.key)}
                                onPress={() => onItemPress(item)}
                                linkRoute={linkRoute}
                            >
                                {!!item.badgeText && <FlatNavSubnavItem.Badge text={item.badgeText} />}
                            </FlatNavSubnavItem.Link>
                        </FlatNavSubnavItem>
                    );
                })}
                <View
                    style={styles.flatNavigationBarSubnavRule}
                    pointerEvents="none"
                />
                <FlatNavSubnavMarker top={getFlatNavSubnavMarkerTop(subnavItems, activeItemKey, ROW_HEIGHTS)} />
            </View>
        </Accordion>
    );
}

export default FlatNavSectionSubnav;
export type {FlatNavSectionSubnavProps};
