import ActivityIndicator from '@components/ActivityIndicator';
import UserAvatar from '@components/Avatar/UserAvatar';
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import Header from '@components/Header';
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {isPolicyAdmin} from '@libs/PolicyUtils';

import Navigation from '@navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import {AccountingContextProvider} from '@pages/workspace/accounting/AccountingContext';
import AccountingErrorRow from '@pages/workspace/accounting/AccountingErrorRow';
import FailedExportsRetryRow from '@pages/workspace/accounting/FailedExportsRetryRow';
import type {ConnectionsAccountingPageProps} from '@pages/workspace/accounting/types';
import useConnectedAccountingIntegration from '@pages/workspace/accounting/useConnectedAccountingIntegration';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import {openOldDotLink} from '@userActions/Link';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import ConnectionIdentifiers from './ConnectionIdentifiers';

/** Settings for the workspace's connected accounting integration, opened from the Connections page. */
function ConnectionsAccountingPage({policy}: ConnectionsAccountingPageProps) {
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.accounting');
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const session = useSession();
    const policyID = policy?.id;
    const {
        connectedIntegration,
        connectedIntegrationDisplayName,
        isSyncInProgress,
        hasSyncError,
        hasUnsupportedNDIntegration,
        synchronizationError,
        canWriteAccounting,
        overflowMenu,
        hasAuthError,
        credentialsActionText,
        openCredentialsFlow,
        connectionDetails,
        hasAccountingConnection,
        qboTokenExpiryHint,
        netSuiteOAuthMigrationHint,
        oldDotPolicyConnectionsURL,
    } = useConnectedAccountingIntegration(policy, {
        // These settings have nothing to show once the integration is gone
        onDisconnectConfirmed: (disconnect) => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID), {afterTransition: disconnect}),
    });
    const entityRow = connectionDetails?.entityRow;
    const configurationRows = connectionDetails?.configurationRows ?? [];
    const entityPressProps = entityRow?.onPress ? {onPress: callIfAuthenticated(entityRow.onPress, session), sentryLabel: entityRow.sentryLabel} : {};
    const connectionHint = qboTokenExpiryHint ?? netSuiteOAuthMigrationHint;
    const shouldShowCredentialsButton = hasAuthError && canWriteAccounting && !isSyncInProgress;
    const isWorkspaceAdmin = isPolicyAdmin(policy);

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            shouldBeBlocked={!connectedIntegration && !hasUnsupportedNDIntegration}
            fullPageNotFoundViewProps={{onBackButtonPress: () => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID))}}
        >
            <ScreenWrapper
                testID="ConnectionsAccountingPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <Header>
                    <Header.BackButton onPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID))} />
                    {!!connectionDetails?.icon && (
                        <UserAvatar
                            containerStyles={[StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(CONST.AVATAR_SIZE.DEFAULT)), styles.mr3]}
                            size={CONST.AVATAR_SIZE.DEFAULT}
                            source={connectionDetails.icon}
                            accountID={CONST.DEFAULT_NUMBER_ID}
                        />
                    )}
                    <Header.Title
                        title={connectionDetails?.title ?? connectedIntegrationDisplayName ?? translate('workspace.common.accounting')}
                        subtitle={connectionDetails?.connectionMessage}
                        titleStyles={[styles.textNormal, styles.lineHeightLarge]}
                    />
                    {!!connectionDetails && isSyncInProgress && <ActivityIndicator style={styles.popoverMenuIcon} />}
                    {!!connectionDetails && canWriteAccounting && !isSyncInProgress && <Header.ThreeDotsMenu items={overflowMenu} />}
                </Header>
                <ScrollView
                    contentContainerStyle={[styles.flexGrow1, styles.pt3]}
                    addBottomSafeAreaPadding
                >
                    <View style={styles.flex1}>
                        {!!synchronizationError && (
                            <AccountingErrorRow
                                message={synchronizationError}
                                style={[styles.ph5, styles.mb3]}
                            >
                                {shouldShowCredentialsButton && (
                                    <Button
                                        size={CONST.BUTTON_SIZE.SMALL}
                                        variant={CONST.BUTTON_VARIANT.DANGER}
                                        onPress={openCredentialsFlow}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.ACCOUNTING_CREDENTIALS_BUTTON}
                                    >
                                        <Button.Text>{credentialsActionText}</Button.Text>
                                    </Button>
                                )}
                            </AccountingErrorRow>
                        )}
                        {!!connectionHint && (
                            <FormHelpMessage
                                isError={false}
                                shouldShowRedDotIndicator={false}
                                message={connectionHint}
                                style={[styles.ph5, styles.mb3]}
                            />
                        )}
                        {!!policyID && canWriteAccounting && (
                            <FailedExportsRetryRow
                                policyID={policyID}
                                style={[styles.ph5, styles.mb3]}
                            />
                        )}
                        {!hasUnsupportedNDIntegration && !!entityRow && (
                            <OfflineWithFeedback
                                pendingAction={entityRow.pendingAction}
                                shouldDisableStrikeThrough
                            >
                                <MenuItem.Root {...entityPressProps}>
                                    <MenuItem.Row>
                                        <MenuItem.Content>
                                            <MenuItem.FieldName>{entityRow.description}</MenuItem.FieldName>
                                            {!!entityRow.title && <MenuItem.FieldValue style={styles.fontWeightNormal}>{entityRow.title}</MenuItem.FieldValue>}
                                        </MenuItem.Content>
                                        {(!!entityRow.brickRoadIndicator || !!entityRow.onPress) && (
                                            <MenuItem.Trailing>
                                                {!!entityRow.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={entityRow.brickRoadIndicator} />}
                                                {!!entityRow.onPress && <MenuItem.Chevron />}
                                            </MenuItem.Trailing>
                                        )}
                                    </MenuItem.Row>
                                </MenuItem.Root>
                            </OfflineWithFeedback>
                        )}
                        {!hasUnsupportedNDIntegration &&
                            configurationRows.map((menuItem) => {
                                const pressProps = menuItem.onPress ? {onPress: callIfAuthenticated(menuItem.onPress, session), sentryLabel: menuItem.sentryLabel} : {};

                                return (
                                    <OfflineWithFeedback
                                        pendingAction={menuItem.pendingAction}
                                        key={menuItem.title}
                                        shouldDisableStrikeThrough
                                    >
                                        <MenuItem.Root {...pressProps}>
                                            <MenuItem.Row>
                                                <MenuItem.Leading>
                                                    <MenuItem.Icon src={menuItem.icon} />
                                                </MenuItem.Leading>
                                                <MenuItem.Content>
                                                    <MenuItem.Title>{menuItem.title}</MenuItem.Title>
                                                </MenuItem.Content>
                                                <MenuItem.Trailing>
                                                    {!!menuItem.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={menuItem.brickRoadIndicator} />}
                                                    <MenuItem.Chevron />
                                                </MenuItem.Trailing>
                                            </MenuItem.Row>
                                        </MenuItem.Root>
                                    </OfflineWithFeedback>
                                );
                            })}
                        {hasUnsupportedNDIntegration && !!policyID && isWorkspaceAdmin && hasSyncError && (
                            <FormHelpMessage
                                isError
                                style={[styles.menuItemError, styles.ph5]}
                                message={translate('workspace.accounting.errorODIntegration', oldDotPolicyConnectionsURL)}
                                shouldRenderMessageAsHTML
                            />
                        )}
                        {hasUnsupportedNDIntegration && !!policyID && isWorkspaceAdmin && !hasSyncError && (
                            <FormHelpMessage
                                shouldShowRedDotIndicator={false}
                                style={styles.ph5}
                            >
                                <Text>
                                    <TextLink
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.GO_TO_CLASSIC_SETTINGS_LINK}
                                        onPress={() => {
                                            // Go to Expensify Classic.
                                            openOldDotLink(CONST.OLDDOT_URLS.POLICY_CONNECTIONS_URL(policyID));
                                        }}
                                    >
                                        {translate('workspace.accounting.goToODToSettings')}
                                    </TextLink>
                                </Text>
                            </FormHelpMessage>
                        )}
                        {hasUnsupportedNDIntegration && !!policyID && !isWorkspaceAdmin && (
                            <FormHelpMessage
                                isError={hasSyncError}
                                shouldShowRedDotIndicator={hasSyncError}
                                style={[hasSyncError && styles.menuItemError, styles.ph5]}
                                message={translate(hasSyncError ? 'workspace.accounting.errorODIntegrationNonAdmin' : 'workspace.accounting.goToODToSettingsNonAdmin')}
                            />
                        )}
                    </View>
                    {!hasUnsupportedNDIntegration && hasAccountingConnection && (
                        // The panel's flex1 content above pushes these to the bottom, where the design puts them
                        <ConnectionIdentifiers
                            policy={policy}
                            connectionName={connectedIntegration}
                        />
                    )}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

function ConnectionsAccountingPageWrapper(props: ConnectionsAccountingPageProps) {
    return (
        <AccountingContextProvider policy={props.policy}>
            <ConnectionsAccountingPage {...props} />
        </AccountingContextProvider>
    );
}

export default withPolicyConnections(ConnectionsAccountingPageWrapper);
