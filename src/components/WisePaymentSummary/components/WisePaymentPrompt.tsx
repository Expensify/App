import RenderHTML from '@components/RenderHTML';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

const NON_BREAKING_SPACE = '\u00A0';

type WisePaymentPromptProps = {
    /** The quote the admin confirms */
    children: ReactNode;

    /** How the disclosure names the button that confirms the payment, without the amount the button shows */
    buttonText: string;
};

/** The quote with Wise's terms under it */
function WisePaymentPrompt({children, buttonText}: WisePaymentPromptProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    // Non-breaking spaces keep the quoted button text, like "Pay all", and each link label on one line in the disclosure
    const disclosure = translate('iou.wisePaymentSummary.paymentDisclosure', {buttonText: buttonText.replaceAll(' ', NON_BREAKING_SPACE)}).replaceAll(
        /(<a [^>]*>)([^<]*)(<\/a>)/g,
        (link, openingTag: string, label: string, closingTag: string) => `${openingTag}${label.replaceAll(' ', NON_BREAKING_SPACE)}${closingTag}`,
    );

    return (
        <View>
            {children}
            {/* With the buttons' own top margin, the bottom margin leaves the same 20px gap under the disclosure as above it */}
            <View style={[styles.mt5, styles.mb1]}>
                <RenderHTML html={disclosure} />
            </View>
        </View>
    );
}

export default WisePaymentPrompt;
