/** The frame shared by every subnav of the flat navigation bar: the accordion that opens and closes it, the rule beside its rows, and the indicator of the active row. */
import Accordion from '@components/Accordion';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

import FlatNavSubnavIndicator from './FlatNavSubnavIndicator';

/** Height of the subnav's rows, which is fixed so the active row's position can be worked out without measuring */
const FLAT_NAV_SUBNAV_ITEM_HEIGHT = variables.flatNavigationBarSubnavItemHeight;

type FlatNavSubnavContainerProps = {
    /** The subnav's rows, each a `FlatNavSubnavItem` */
    children: React.ReactNode;

    /** Whether the list is open. It closes without unmounting, which lets it animate. */
    isVisible: boolean;

    /** Distance from the top of the list to the active row. Undefined when no row is active. */
    activeRowTop: number | undefined;
};

function FlatNavSubnavContainer({children, isVisible, activeRowTop}: FlatNavSubnavContainerProps) {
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
                {/* The rule is drawn first and the rows last, so the indicator sits over the rule and under the rows. */}
                <View
                    style={styles.flatNavigationBarSubnavRule}
                    pointerEvents="none"
                />
                <FlatNavSubnavIndicator top={activeRowTop} />
                {children}
            </View>
        </Accordion>
    );
}

export default FlatNavSubnavContainer;
export {FLAT_NAV_SUBNAV_ITEM_HEIGHT};
