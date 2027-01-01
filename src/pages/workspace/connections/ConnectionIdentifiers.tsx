/** Read-only connection identifiers displayed in accounting integration panels. */
import FSClassView from '@components/FSClassView';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useRecordableAccessibilityLabel from '@hooks/useRecordableAccessibilityLabel';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type FooterProps = {
    children: React.ReactNode;
};

/** Masked block at the bottom of the panel that holds the identifier lines. */
function Footer({children}: FooterProps) {
    const styles = useThemeStyles();
    return (
        <FSClassView
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            style={[styles.ph5, styles.pv5]}
        >
            {children}
        </FSClassView>
    );
}

type IdentifierProps = {
    /** Translated name of the field */
    label: string;

    /** Field value, which is blank for roles that don't receive it */
    value: string | null | undefined;

    /** Pending action of an offline change to the field */
    pendingAction?: PendingAction;
};

/** One "Label: value" line, hidden when the value is blank. */
function Identifier({label, value, pendingAction}: IdentifierProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const trimmedValue = value?.trim();
    const identifierText = trimmedValue ? translate('workspace.connections.connectionIdentifier', {label, value: trimmedValue}) : '';
    const accessibilityLabel = useRecordableAccessibilityLabel(identifierText);
    if (!trimmedValue) {
        return null;
    }
    return (
        <OfflineWithFeedback
            pendingAction={pendingAction}
            shouldDisableStrikeThrough
        >
            <Text
                variant="label"
                style={[styles.textSupporting, styles.breakWord]}
                accessibilityLabel={accessibilityLabel}
            >
                {identifierText}
            </Text>
        </OfflineWithFeedback>
    );
}

type ConnectionIdentifiersProps = {
    /** Workspace whose connection is shown */
    policy: OnyxEntry<Policy>;

    /** Integration the panel is for */
    connectionName: ConnectionName | undefined;
};

/** Non-secret identifiers of the connected integration. Each integration reads only its own fields, never the whole credentials object. */
function ConnectionIdentifiers({policy, connectionName}: ConnectionIdentifiersProps) {
    const {translate} = useLocalize();

    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT: {
            const credentials = policy?.connections?.intacct?.config?.credentials;
            if (!credentials?.companyID?.trim() && !credentials?.userID?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('common.companyID')}
                        value={credentials?.companyID}
                    />
                    <Identifier
                        label={translate('common.userID')}
                        value={credentials?.userID}
                    />
                </Footer>
            );
        }
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE: {
            const accountID = policy?.connections?.netsuite?.accountID;
            if (!accountID?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('workspace.netsuite.tokenInput.formSteps.enterCredentials.formInputs.netSuiteAccountID')}
                        value={accountID}
                    />
                </Footer>
            );
        }
        case CONST.POLICY.CONNECTIONS.NAME.QBO: {
            const config = policy?.connections?.quickbooksOnline?.config;
            if (!config?.realmId?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('common.companyID')}
                        value={config.realmId}
                        pendingAction={config.pendingFields?.realmId}
                    />
                </Footer>
            );
        }
        case CONST.POLICY.CONNECTIONS.NAME.QBD: {
            const companyFileName = policy?.connections?.quickbooksDesktop?.config?.credentials?.companyFileName;
            if (!companyFileName?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('workspace.qbd.companyFile')}
                        value={companyFileName}
                    />
                </Footer>
            );
        }
        case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL: {
            const environmentName = policy?.connections?.businessCentral?.config?.credentials?.environmentName;
            if (!environmentName?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('common.environmentName')}
                        value={environmentName}
                    />
                </Footer>
            );
        }
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA: {
            const enterpriseUrl = policy?.connections?.financialforce?.config?.credentials?.enterpriseUrl;
            if (!enterpriseUrl?.trim()) {
                return null;
            }
            return (
                <Footer>
                    <Identifier
                        label={translate('workspace.certinia.salesforceInstanceURL')}
                        value={enterpriseUrl}
                    />
                </Footer>
            );
        }
        default:
            return null;
    }
}

export default ConnectionIdentifiers;
