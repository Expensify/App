import useTodoCounts from '@hooks/useTodoCounts';

import {applyFlatNavTodoCounts} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSection} from '@libs/Navigation/FlatNav/types';

import type {FlatNavSectionSubnavProps} from './FlatNavSectionSubnav';

import FlatNavSectionSubnav from './FlatNavSectionSubnav';

type FlatNavCannedSectionSubnavProps = Omit<FlatNavSectionSubnavProps, 'items'> & {
    /** A section of suggested searches, as the rows list them, without badges */
    section: FlatNavSection;
};

/** A separate component so the to-dos are only counted while the subnav is on screen. */
function FlatNavCannedSectionSubnav({section, activeItemKey, isVisible, onItemPress}: FlatNavCannedSectionSubnavProps) {
    const {counts} = useTodoCounts();

    return (
        <FlatNavSectionSubnav
            items={applyFlatNavTodoCounts(section, counts).items}
            activeItemKey={activeItemKey}
            isVisible={isVisible}
            onItemPress={onItemPress}
        />
    );
}

export default FlatNavCannedSectionSubnav;
