import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import Text from './Text';

type HiddenAccessibilityDescriptionProps = {
    /** Text read as the description of the elements that point at `nativeID` with `aria-describedby` */
    description: string | undefined;

    nativeID: string;
};

/**
 * Text that is never shown, for an element to point at with `aria-describedby` on the web. Screen readers still read hidden
 * text an element points at, so the element is described without the text going into a recorded attribute.
 */
function HiddenAccessibilityDescription({description, nativeID}: HiddenAccessibilityDescriptionProps) {
    const styles = useThemeStyles();

    if (!description) {
        return null;
    }

    return (
        <Text
            nativeID={nativeID}
            style={styles.dNone}
            // Copying a selection reads hidden text too, so it's marked to stay out of what the user copies
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
        >
            {description}
        </Text>
    );
}

export default HiddenAccessibilityDescription;
