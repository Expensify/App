/**
 * One card that shows Reimbursements and Company cards side by side, each with its own title, for a member who has a
 * single stat in each. Two separate cards would leave most of their width empty.
 */
import Text from '@components/Text';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactElement} from 'react';

import React from 'react';
import {View} from 'react-native';

import SpendSectionContainer from './SpendSectionContainer';
import SpendStatGrid from './SpendStatGrid';

type CombinedSpendSectionProps = {
    reimbursementsTitle: string;

    companyTitle: string;

    /** The only Reimbursements stat, then the only company card stat. Each needs a `key`. */
    stats: [ReactElement, ReactElement];
};

function CombinedSpendSection({reimbursementsTitle, companyTitle, stats}: CombinedSpendSectionProps) {
    const styles = useThemeStyles();
    const theme = useTheme();

    // The titles pull out and pad by the same amount as the stats in SpendStatGrid, so each title lines up with its column.
    const titleStyle = [styles.getWidgetContainerTitleStyle(theme.text), styles.flex1, styles.ph3];
    const titles = (
        <View style={[styles.flexRow, styles.mhn3]}>
            <Text style={titleStyle}>{reimbursementsTitle}</Text>
            <Text style={titleStyle}>{companyTitle}</Text>
        </View>
    );

    return (
        <SpendSectionContainer
            testID="combined-spend-section"
            titleContent={titles}
        >
            <SpendStatGrid cards={stats} />
        </SpendSectionContainer>
    );
}

export default CombinedSpendSection;
