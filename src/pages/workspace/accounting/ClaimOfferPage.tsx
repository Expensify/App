import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useGetReceiptPartnersIntegrationData from '@hooks/useGetReceiptPartnersIntegrationData';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {openExternalLink} from '@libs/actions/Link';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getConnectedIntegration} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import {AccountingContextProvider, useAccountingActions} from './AccountingContext';

type IntegrationType = typeof CONST.POLICY.CONNECTIONS.NAME.XERO | typeof CONST.POLICY.RECEIPT_PARTNERS.NAME.UBER;

type IntegrationConfig = {
    headerTitle: string;
    headline: string;
    descriptionHtml: string;
    claimOfferLink?: string;
    connectButtonText: string;
    connectionName: string;
    onConnect: () => void;
    connectSentryLabel: SentryLabel;
};

type ClaimOfferPageProps = WithPolicyConnectionsProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.CLAIM_OFFER>;

function ClaimOfferPage({route, policy}: ClaimOfferPageProps) {
    const {integration, policyID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {startIntegrationFlow} = useAccountingActions();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['TreasureChestGreenWithSparkle']);
    const integrations = policy?.receiptPartners;
    const {isUberConnected} = useGetReceiptPartnersIntegrationData(policyID);
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);

    const accountingIntegrations = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES;
    const syncingAccountingIntegration = accountingIntegrations.find((integrationName) => integrationName === connectionSyncProgress?.connectionName);
    const connectedIntegration = getConnectedIntegration(policy, accountingIntegrations) ?? syncingAccountingIntegration;

    const isConnectedToIntegration =
        integration === CONST.POLICY.CONNECTIONS.NAME.XERO
            ? connectedIntegration === CONST.POLICY.CONNECTIONS.NAME.XERO
            : integration === CONST.POLICY.RECEIPT_PARTNERS.NAME.UBER && isUberConnected;

    const integrationConfig: Record<IntegrationType, IntegrationConfig> = {
        xero: {
            connectSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CLAIM_OFFER_CONNECT.XERO,
            headerTitle: translate('workspace.accounting.xero'),
            headline: translate('workspace.accounting.claimOffer.xero.headline'),
            descriptionHtml: translate('workspace.accounting.claimOffer.xero.description'),
            claimOfferLink: CONST.XERO_PARTNER_LINK,
            connectButtonText: translate('workspace.accounting.claimOffer.xero.connectButton'),
            connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO,
            onConnect: () => {
                startIntegrationFlow({name: CONST.POLICY.CONNECTIONS.NAME.XERO});
            },
        },
        uber: {
            connectSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CLAIM_OFFER_CONNECT.UBER,
            headerTitle: translate('workspace.accounting.claimOffer.uber.headerTitle'),
            headline: translate('workspace.accounting.claimOffer.uber.headline'),
            descriptionHtml: translate('workspace.accounting.claimOffer.uber.description'),
            connectButtonText: translate('workspace.accounting.claimOffer.uber.connectButton'),
            connectionName: CONST.POLICY.RECEIPT_PARTNERS.NAME.UBER,
            onConnect: () => {
                // Connections offers Uber before Receipt partners is on, so the feature is turned on as Uber connects
                enablePolicyFeatureForConnection(policy, CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED);
                openExternalLink(`${CONST.UBER_CONNECT_URL}?${integrations?.uber?.connectFormData}`);
            },
        },
    };

    useEffect(() => {
        if (!isConnectedToIntegration) {
            return;
        }
        Navigation.dismissModal();
    }, [isConnectedToIntegration]);

    // The integration comes from the URL, so a link with any other value gets the not-found page
    const config = integration === CONST.POLICY.CONNECTIONS.NAME.XERO || integration === CONST.POLICY.RECEIPT_PARTNERS.NAME.UBER ? integrationConfig[integration] : undefined;
    if (!config) {
        return <NotFoundPage />;
    }

    const handleClaimOffer = () => {
        if (!config.claimOfferLink) {
            return;
        }
        openExternalLink(config.claimOfferLink);
    };

    const handleConnect = () => {
        config.onConnect();
    };

    const buttons = (
        <FixedFooter style={[styles.mtAuto, styles.gap3]}>
            {!!config.claimOfferLink && (
                <ButtonDisabledWhenOffline
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CLAIM_OFFER}
                    onPress={handleClaimOffer}
                    size={CONST.BUTTON_SIZE.LARGE}
                >
                    <Button.Text>{translate('subscription.billingBanner.earlyDiscount.claimOffer')}</Button.Text>
                </ButtonDisabledWhenOffline>
            )}
            <ButtonDisabledWhenOffline
                sentryLabel={config.connectSentryLabel}
                onPress={handleConnect}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
            >
                <Button.Text>{config.connectButtonText}</Button.Text>
            </ButtonDisabledWhenOffline>
        </FixedFooter>
    );

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            // Connections shows offers whether or not their feature is on, so only the write access check applies
            policyFeature={CONST.POLICY.POLICY_FEATURE.MORE_FEATURES}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                includeSafeAreaPaddingBottom
                shouldEnableMaxHeight
                testID={ClaimOfferPage.displayName}
            >
                <HeaderWithBackButtonAndTitle title={config.headerTitle} />
                <ScrollView contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pb5]}>
                    <View style={[styles.flexGrow1, styles.justifyContentCenter]}>
                        <View style={[styles.alignItemsCenter, styles.mb5]}>
                            <Icon
                                src={expensifyIcons.TreasureChestGreenWithSparkle}
                                width={194}
                                height={192}
                                additionalStyles={[styles.mb5]}
                            />
                        </View>
                        <View>
                            <Text style={[styles.textHeadlineH1, styles.textAlignCenter, styles.mb3]}>{config.headline}</Text>
                            <View style={[styles.renderHTML, styles.textAlignCenter, styles.alignItemsCenter]}>
                                <RenderHTML html={config.descriptionHtml} />
                            </View>
                        </View>
                    </View>
                </ScrollView>
                {buttons}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

ClaimOfferPage.displayName = 'ClaimOfferPage';

function ClaimOfferPageWrapper(props: ClaimOfferPageProps) {
    return (
        <AccountingContextProvider policy={props.policy}>
            <ClaimOfferPage {...props} />
        </AccountingContextProvider>
    );
}
export default withPolicyConnections(ClaimOfferPageWrapper);
