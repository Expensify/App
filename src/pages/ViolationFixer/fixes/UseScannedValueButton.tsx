import Button from '@components/Button';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type UseScannedValueButtonProps = {
    /** The value read off the receipt, already formatted for display */
    value: string;

    /** Puts the value into the card's draft */
    onPress: () => void;
};

/** The "Use $42.50" chip under a field, right-aligned, that copies the value SmartScan read off the receipt into it. */
function UseScannedValueButton({value, onPress}: UseScannedValueButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    return (
        <View style={[styles.flexRow, styles.justifyContentEnd, styles.mt2]}>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={onPress}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.USE_SCANNED_VALUE}
            >
                <Button.Text>{translate('violationFixer.useScannedValue', {value})}</Button.Text>
            </Button>
        </View>
    );
}

export default UseScannedValueButton;
