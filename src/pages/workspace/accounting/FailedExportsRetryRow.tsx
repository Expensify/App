import Button from '@components/Button';

import useFailedExportsToRetry from '@hooks/useFailedExportsToRetry';
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import AccountingErrorRow from './AccountingErrorRow';

type FailedExportsRetryRowProps = {
    policyID: string;

    style?: StyleProp<ViewStyle>;
};

/**
 * Offers to export again, or to ignore, the reports whose export to the accounting integration failed.
 */
function FailedExportsRetryRow({policyID, style}: FailedExportsRetryRowProps) {
    const {translate} = useLocalize();
    const {integrationName, count} = useFailedExportsToRetry(policyID);

    if (!integrationName || count === 0) {
        return null;
    }

    return (
        <AccountingErrorRow
            message={translate('workspace.accounting.failedExportsToRetry.message', {count, integrationName})}
            style={style}
        >
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                variant={CONST.BUTTON_VARIANT.DANGER}
                onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RETRY_FAILED_EXPORTS.getRoute(policyID))}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_REVIEW}
            >
                <Button.Text>{translate('common.review')}</Button.Text>
            </Button>
        </AccountingErrorRow>
    );
}

export default FailedExportsRetryRow;
