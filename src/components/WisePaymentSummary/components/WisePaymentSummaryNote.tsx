import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type WisePaymentSummaryNoteProps = {
    children: string;
};

/** Text under the payment summary rows, such as why an amount is an estimate */
function WisePaymentSummaryNote({children}: WisePaymentSummaryNoteProps) {
    const styles = useThemeStyles();

    return <Text style={styles.textLabelSupporting}>{children}</Text>;
}

export default WisePaymentSummaryNote;
