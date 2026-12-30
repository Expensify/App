import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import RenderHTML from './RenderHTML';

/** "I accept the Expensify Terms of Service and Privacy Policy", with both as links, for the terms checkbox on the ABA bank account forms */
function TermsAndPrivacyLabel() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    // CheckboxWithLabel indents and wraps plain text labels but not custom ones, so this does the same to line up with them
    return (
        <View style={[styles.ml1, styles.flexShrink1]}>
            <RenderHTML html={translate('common.acceptTermsAndPrivacy')} />
        </View>
    );
}

export default TermsAndPrivacyLabel;
