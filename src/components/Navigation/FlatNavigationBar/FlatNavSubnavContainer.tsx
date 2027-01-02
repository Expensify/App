/** The frame shared by every subnav of the flat navigation bar: the accordion that opens and closes it, the rule beside its rows, and the marker of the active row. */
import Accordion from '@components/Accordion';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

import FlatNavSubnavMarker from './FlatNavSubnavMarker';

/** Heights of the subnav's rows, which are fixed so the marker's position can be worked out without measuring */
const FLAT_NAV_SUBNAV_ROW_HEIGHTS = {
    item: variables.flatNavigationBarSubnavItemHeight,
    marker: variables.flatNavigationBarSubnavMarkerHeight,
};

type FlatNavSubnavContainerProps = {
    /** The subnav's rows, each a `FlatNavSubnavItem` */
    children: React.ReactNode;

    /** Whether the list is open. It closes without unmounting, which lets it animate. */
    isVisible: boolean;

    /** Distance from the top of the list to the marker. Undefined when no row is active. */
    markerTop: number | undefined;
};

function FlatNavSubnavContainer({children, isVisible, markerTop}: FlatNavSubnavContainerProps) {
    const styles = useThemeStyles();
    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(isVisible);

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
                {children}
                <View
                    style={styles.flatNavigationBarSubnavRule}
                    pointerEvents="none"
                />
                <FlatNavSubnavMarker top={markerTop} />
            </View>
        </Accordion>
    );
}

export default FlatNavSubnavContainer;
export {FLAT_NAV_SUBNAV_ROW_HEIGHTS};
