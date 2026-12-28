/** "Go back" link on the receipt status pills, which drops the capture so the user can take the photo again. */
import TextLink from '@components/TextLink';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

type ReceiptGoBackLinkProps = {
    onPress: () => void;
};

function ReceiptGoBackLink({onPress}: ReceiptGoBackLinkProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    return (
        <TextLink
            onPress={onPress}
            // The pill is an inverse surface, where the default link color is too faint to read.
            style={styles.growlNotificationActionText}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_STEP.SCAN.GO_BACK}
        >
            {translate('common.goBack')}
        </TextLink>
    );
}

export default ReceiptGoBackLink;
