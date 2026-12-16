/** The sections the Spend row was split into. */
import useSignedInLinkRoute from '@components/Navigation/NavigationTabBar/useSignedInLinkRoute';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useSingleExecution from '@hooks/useSingleExecution';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {
    doesRouteOpenPreloadedSearch,
    FLAT_NAV_SECTION_DEFINITIONS,
    getFlatNavSubnavContent,
    getFlatNavSubnavItems,
    hasFlatNavSectionTodoSearch,
    isFlatNavSubnavRowActive,
    shouldShowFlatNavSectionSubnav,
} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import useFlatNavSectionRows from '@libs/Navigation/FlatNav/useFlatNavSectionRows';
import useShouldUseAccountingSubtabs from '@libs/Navigation/FlatNav/useShouldUseAccountingSubtabs';
import {getIdlePreloadedSearchQuery, setIsSearchTabHovered} from '@libs/Navigation/helpers/searchTabPreloadStore';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React, {Fragment} from 'react';

import type {FlatNavItemProps} from './FlatNavItem';

import FlatNavCannedSectionSubnav from './FlatNavCannedSectionSubnav';
import FlatNavItem from './FlatNavItem';
import FlatNavSavedSectionSubnav from './FlatNavSavedSectionSubnav';
import FlatNavSectionTodoItem from './FlatNavSectionTodoItem';
import FlatNavTodoCountsProvider from './FlatNavTodoCountsProvider';
import useFlatNavSectionPress from './useFlatNavSectionPress';

type FlatNavSpendSectionsProps = {
    isSearchSelected: boolean;

    /** Whether the bar is drawn as an icon rail, which has no room for the subnav */
    isVisuallyCollapsed: boolean;
};

const FLAT_NAV_SECTION_ICON_NAMES = FLAT_NAV_SECTION_DEFINITIONS.map((definition) => definition.iconName);

const SECTION_SENTRY_LABELS: Record<FlatNavSectionID, SentryLabel> = {
    [FLAT_NAV.SECTION.EXPENSES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.EXPENSES,
    [FLAT_NAV.SECTION.REPORTS]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.REPORTS,
    [FLAT_NAV.SECTION.INVOICES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.INVOICES,
    [FLAT_NAV.SECTION.ACCOUNTING]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.ACCOUNTING,
    [FLAT_NAV.SECTION.TRAVEL]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.TRAVEL,
    [FLAT_NAV.SECTION.SAVED]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.FLAT_NAV_SECTION.SAVED,
};

/**
 * Only the active section's subnav computes saved search titles and each item's to-do count, because both read a lot of
 * Onyx. The rows of sections with to-do searches share one deferred classification for their total.
 */
function FlatNavSpendSections({isSearchSelected, isVisuallyCollapsed}: FlatNavSpendSectionsProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {singleExecution} = useSingleExecution();
    const icons = useMemoizedLazyExpensifyIcons(FLAT_NAV_SECTION_ICON_NAMES);
    const sections = useFlatNavSectionRows(isSearchSelected);
    const activeItem = useActiveFlatNavItem(sections, isSearchSelected);
    const {navigateToItem, getSectionRoute} = useFlatNavNavigation();
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const pressSection = useFlatNavSectionPress({isSearchSelected, activeItem});
    const shouldUseAccountingSubtabs = useShouldUseAccountingSubtabs();

    return (
        <FlatNavTodoCountsProvider>
            {sections.map((section) => {
                const isActiveSection = activeItem?.sectionID === section.id;
                const shouldShowSubnav = isActiveSection && shouldShowFlatNavSectionSubnav(section, shouldUseAccountingSubtabs);
                const subnavContent = getFlatNavSubnavContent(section, activeItem?.itemKey, shouldUseAccountingSubtabs);
                const sectionRoute = getSectionRoute(section, isSearchSelected && isActiveSection);
                // Pressing the row neither opens nor closes its subnav, so a row whose subnav is hidden is not announced as collapsed.
                const isSubnavListed = shouldShowSubnav && !isVisuallyCollapsed;
                // The highlight moves to the selected subnav row while the subnav is listed, so the section row is not highlighted twice.
                const isSubnavItemSelected = isSubnavListed && isFlatNavSubnavRowActive(getFlatNavSubnavItems(subnavContent.section.items, isOffline), subnavContent.activeItemKey);
                const rowProps = {
                    isCollapsed: isVisuallyCollapsed,
                    label: translate(section.translationPath),
                    icon: icons[section.iconName],
                    isSelected: isActiveSection,
                    isHighlighted: isActiveSection && !isSubnavItemSelected,
                    isExpanded: isSubnavListed || undefined,
                    sentryLabel: SECTION_SENTRY_LABELS[section.id],
                    onPress: singleExecution(() => pressSection(section)),
                    linkRoute: sectionRoute ? getSignedInLinkRoute(sectionRoute) : undefined,
                    // Only a row that opens the preloaded search may unfreeze the preloaded tab.
                    onHoverIn: () => setIsSearchTabHovered(doesRouteOpenPreloadedSearch(sectionRoute, getIdlePreloadedSearchQuery())),
                    onHoverOut: () => setIsSearchTabHovered(false),
                } satisfies FlatNavItemProps;
                return (
                    <Fragment key={section.id}>
                        {hasFlatNavSectionTodoSearch(section.id) ? (
                            <FlatNavSectionTodoItem
                                section={section}
                                isSubnavListed={isSubnavListed}
                                {...rowProps}
                            />
                        ) : (
                            <FlatNavItem {...rowProps} />
                        )}
                        {shouldShowSubnav &&
                            (section.id === FLAT_NAV.SECTION.SAVED ? (
                                <FlatNavSavedSectionSubnav
                                    activeItemKey={activeItem?.itemKey}
                                    isVisible={!isVisuallyCollapsed}
                                    onItemPress={singleExecution(navigateToItem)}
                                />
                            ) : (
                                <FlatNavCannedSectionSubnav
                                    section={subnavContent.section}
                                    activeItemKey={subnavContent.activeItemKey}
                                    isVisible={!isVisuallyCollapsed}
                                    onItemPress={singleExecution(navigateToItem)}
                                />
                            ))}
                    </Fragment>
                );
            })}
        </FlatNavTodoCountsProvider>
    );
}

export default FlatNavSpendSections;
