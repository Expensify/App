/**
 * Wraps a push row, like Country with a chevron, inside `FormFields`. The row pads its text on every side, so the wrapper
 * stretches it to the screen edges and pulls it into the field gap, and the row's text lines up with the fields around it.
 */
import FSClassView from '@components/FSClassView';

import useThemeStyles from '@hooks/useThemeStyles';

import type {FSClass} from '@libs/Fullstory/types';

import formSpacingStyles from '@styles/formSpacingStyles';

import type {ReactNode} from 'react';

import React from 'react';

type FormPushRowProps = {
    children: ReactNode;

    /** FullStory class for the row, for a row that shows sensitive data and doesn't mask itself */
    forwardedFSClass?: FSClass;
};

function FormPushRow({children, forwardedFSClass}: FormPushRowProps) {
    const styles = useThemeStyles();

    return (
        <FSClassView
            forwardedFSClass={forwardedFSClass}
            style={[styles.mhn5, formSpacingStyles.pushRow]}
        >
            {children}
        </FSClassView>
    );
}

export default FormPushRow;
