/** The groups of the member profile, with a divider between each group that renders. A group left out entirely leaves no divider behind. */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React, {Children, Fragment, isValidElement} from 'react';
import {View} from 'react-native';

type MemberDetailsSectionsProps = {
    /** The groups, any of which may be left out */
    children: ReactNode;
};

function MemberDetailsSections({children}: MemberDetailsSectionsProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.w100, styles.mt5, styles.mb5]}>
            {Children.toArray(children).map((section, index) => (
                <Fragment key={isValidElement(section) && section.key ? section.key : index}>
                    {index > 0 && <View style={[styles.sectionDividerLine, styles.mh5, styles.mv3]} />}
                    {section}
                </Fragment>
            ))}
        </View>
    );
}

export default MemberDetailsSections;
