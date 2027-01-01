import BaseWidgetItem from '@components/BaseWidgetItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {PolicyConnectionName} from '@src/types/onyx/Policy';

import React from 'react';

type FixPolicyConnectionProps = {
    /** The connection name that has an error */
    connectionName: PolicyConnectionName;

    /** The policy ID associated with this connection */
    policyID: string;

    /** The policy name associated with this connection */
    policyName: string;

    /** Human-readable integration name to render (e.g. "QuickBooks Online", "Gusto", "BambooHR"). */
    integrationName: string;
};

/** Returns the Connections tab that lists the given connection. */
function getConnectionsTabForConnection(connectionName: PolicyConnectionName) {
    if ((CONST.POLICY.CONNECTIONS.HR_CONNECTION_NAMES as readonly PolicyConnectionName[]).includes(connectionName)) {
        return CONST.TAB.CONNECTIONS.PEOPLE;
    }
    if ((CONST.POLICY.CONNECTIONS.RECRUITING_CONNECTION_NAMES as readonly PolicyConnectionName[]).includes(connectionName)) {
        return CONST.TAB.CONNECTIONS.RECRUITING;
    }
    return CONST.TAB.CONNECTIONS.ACCOUNTING;
}

function FixPolicyConnection({connectionName, policyID, policyName, integrationName}: FixPolicyConnectionProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Connect']);

    const subtitle = policyName
        ? translate('homePage.timeSensitiveSection.fixPolicyConnection.subtitle', {policyName})
        : translate('homePage.timeSensitiveSection.fixPolicyConnection.defaultSubtitle');

    const fixRoute = ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, getConnectionsTabForConnection(connectionName));

    return (
        <BaseWidgetItem
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM.FIX_POLICY_CONNECTION}
            buttonSentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM_BUTTON.FIX_POLICY_CONNECTION}
            icon={icons.Connect}
            title={translate('homePage.timeSensitiveSection.fixPolicyConnection.title', {integrationName})}
            subtitle={subtitle}
            ctaText={translate('homePage.timeSensitiveSection.ctaFix')}
            onCtaPress={() => Navigation.navigate(fixRoute)}
            buttonVariant={CONST.BUTTON_VARIANT.DANGER}
        />
    );
}

export default FixPolicyConnection;
