/**
 * Lists the other workspaces the admin has connected to an accounting integration, so one connection can be copied
 * instead of setting up a new one. Each integration's existing connections screen renders this with its own setup step.
 */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import MenuItemList from '@components/MenuItemList';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useReusablePoliciesConnectedTo from '@hooks/useReusablePoliciesConnectedTo';
import useThemeStyles from '@hooks/useThemeStyles';

import {copyExistingPolicyConnection} from '@libs/actions/connections';
import Navigation from '@libs/Navigation/Navigation';
import {getDefaultWorkspaceAvatar} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {ReusablePolicyConnectionName} from '@src/selectors/Policy';

import React from 'react';

type CopyExistingConnectionPageProps = {
    policyID: string;

    connectionName: ReusablePolicyConnectionName;

    /** Starts a new connection when the admin doesn't want to copy one */
    onCreateNewConnection: () => void;

    testID: string;
};

function CopyExistingConnectionPage({policyID, connectionName, onCreateNewConnection, testID}: CopyExistingConnectionPageProps) {
    const {translate, datetimeToRelative} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['LinkCopy']);
    const {reusablePoliciesConnectedTo} = useReusablePoliciesConnectedTo(connectionName, policyID);
    const connectionDisplayName = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName];

    const menuItems = reusablePoliciesConnectedTo.map((policy) => {
        const lastSuccessfulSyncDate = policy.connections?.[connectionName]?.lastSync?.successfulDate;
        const date = lastSuccessfulSyncDate ? datetimeToRelative(lastSuccessfulSyncDate) : undefined;
        return {
            title: policy.name,
            key: policy.id,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COPY_EXISTING_CONNECTION,
            avatarID: policy.id,
            icon: policy.avatarURL ? policy.avatarURL : getDefaultWorkspaceAvatar(policy.name),
            iconType: CONST.ICON_TYPE_WORKSPACE,
            shouldShowRightIcon: true,
            description: date ? translate('workspace.common.lastSyncDate', connectionDisplayName, date) : connectionDisplayName,
            onPress: () => {
                copyExistingPolicyConnection(policy.id, policyID, connectionName);
                Navigation.dismissModal();
            },
        };
    });

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID={testID}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('workspace.common.connectTo', connectionName)}
                onBackButtonPress={() => Navigation.goBack()}
            />
            <ScrollView style={[styles.flex1]}>
                <Text style={[styles.mh5, styles.mb4]}>{translate('workspace.common.existingConnectionsDescription', connectionName)}</Text>
                <MenuItemNavigation
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CREATE_NEW_CONNECTION}
                    title={translate('workspace.common.createNewConnection')}
                    icon={icons.LinkCopy}
                    onPress={onCreateNewConnection}
                />
                <Text style={[styles.sectionTitle, styles.pl5, styles.pr5, styles.pb2, styles.mt3]}>{translate('workspace.common.existingConnections')}</Text>
                <MenuItemList
                    menuItems={menuItems}
                    shouldUseSingleExecution
                />
            </ScrollView>
        </ScreenWrapper>
    );
}

export default CopyExistingConnectionPage;
