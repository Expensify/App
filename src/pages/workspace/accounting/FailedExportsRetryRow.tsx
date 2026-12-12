import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';

import useFailedExportsToRetry from '@hooks/useFailedExportsToRetry';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type FailedExportsRetryRowProps = {
    policyID: string;

    style?: StyleProp<ViewStyle>;
};

/**
 * Offers to export again, or to ignore, the reports whose export to the accounting integration failed.
 */
function FailedExportsRetryRow({policyID, style}: FailedExportsRetryRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {integrationName, count} = useFailedExportsToRetry(policyID);

    if (!integrationName || count === 0) {
        return null;
    }

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, style]}>
            <FormHelpMessage
                isError
                message={translate('workspace.accounting.failedExportsToRetry.message', {count, integrationName})}
                style={styles.flex1}
            />
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                variant={CONST.BUTTON_VARIANT.DANGER}
                onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RETRY_FAILED_EXPORTS.getRoute(policyID))}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_REVIEW}
            >
                <Button.Text>{translate('common.review')}</Button.Text>
            </Button>
        </View>
    );
}

export default FailedExportsRetryRow;
