import useFlatNavSavedSearchItems from '@libs/Navigation/FlatNav/useFlatNavSavedSearchItems';

import React from 'react';

import type {FlatNavSectionSubnavProps} from './FlatNavSectionSubnav';

import FlatNavSectionSubnav from './FlatNavSectionSubnav';

type FlatNavSavedSectionSubnavProps = Omit<FlatNavSectionSubnavProps, 'items'>;

/** A separate component so the saved search titles are only resolved while the subnav is on screen. */
function FlatNavSavedSectionSubnav({activeItemKey, isVisible, onItemPress}: FlatNavSavedSectionSubnavProps) {
    const items = useFlatNavSavedSearchItems();

    return (
        <FlatNavSectionSubnav
            items={items}
            activeItemKey={activeItemKey}
            isVisible={isVisible}
            onItemPress={onItemPress}
        />
    );
}

export default FlatNavSavedSectionSubnav;
