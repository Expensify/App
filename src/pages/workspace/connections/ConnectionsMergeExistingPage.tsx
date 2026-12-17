/**
 * Lets an admin connect a workspace to a Merge provider that another of their workspaces already uses. Copying that
 * connection shares its Linked Account, so Merge bills it once. The admin can still start a new connection instead.
 */
import ConnectToMergeFlow from '@components/ConnectToMergeFlow';
import Header from '@components/Header';
import MenuItemList from '@components/MenuItemList';
import type {MenuItemWithLink} from '@components/MenuItemList';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import {copyExistingPolicyConnection} from '@libs/actions/connections';
import {getMergeSetupLink} from '@libs/actions/connections/merge';
import {openPolicyHRPage, openPolicyRecruitingPage} from '@libs/actions/PolicyConnections';
import getPlatform from '@libs/getPlatform';
import type {MergeConnectionName} from '@libs/merge/MergeUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getDefaultWorkspaceAvatar} from '@libs/ReportUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import CopyExistingConnectionRow from '@pages/workspace/accounting/CopyExistingConnectionRow';

import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import MERGE_ATS_PROVIDERS from '@src/CONST/MERGE_ATS_PROVIDERS';
import type {MergeATSProviderSlug} from '@src/CONST/MERGE_ATS_PROVIDERS';
import MERGE_HR_PROVIDERS from '@src/CONST/MERGE_HR_PROVIDERS';
import type {MergeHRProviderSlug} from '@src/CONST/MERGE_HR_PROVIDERS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {reusableMergePoliciesSelector} from '@src/selectors/Merge';
import type Policy from '@src/types/onyx/Policy';

import type {ValueOf} from 'type-fest';

import React, {useEffect, useState} from 'react';

type MergeProvider = {
    displayName: string;
    iconUrl: string;
    beta?: ValueOf<typeof CONST.BETAS>;
};

const CONNECTION_CONFIG = {
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
        mergeCategory: CONST.MERGE.CATEGORY.HRIS,
        featureName: CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED,
        connectionNames: CONST.POLICY.CONNECTIONS.HR_CONNECTION_NAMES,
        title: 'workspace.common.hr',
    },
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {
        mergeCategory: CONST.MERGE.CATEGORY.ATS,
        featureName: CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED,
        connectionNames: CONST.POLICY.CONNECTIONS.RECRUITING_CONNECTION_NAMES,
        title: 'workspace.common.recruiting',
    },
} as const;

type ConnectionsMergeExistingPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.CONNECTIONS_MERGE_EXISTING>;

function isMergeConnectionParam(connectionName: string): connectionName is MergeConnectionName {
    return connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR || connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS;
}

function isMergeProviderSlug(connectionName: MergeConnectionName, providerSlug: string): providerSlug is MergeHRProviderSlug | MergeATSProviderSlug {
    return Object.hasOwn(connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR ? MERGE_HR_PROVIDERS : MERGE_ATS_PROVIDERS, providerSlug);
}

function getMergeProvider(connectionName: MergeConnectionName, providerSlug: MergeHRProviderSlug | MergeATSProviderSlug): MergeProvider | undefined {
    const providers: Record<string, MergeProvider> = connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR ? MERGE_HR_PROVIDERS : MERGE_ATS_PROVIDERS;
    return providers[providerSlug];
}

function ConnectionsMergeExistingPage({route}: ConnectionsMergeExistingPageProps) {
    const {policyID, connectionName: connectionNameParam, providerSlug: providerSlugParam} = route.params;
    const {translate, datetimeToRelative} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const policy = usePolicy(policyID);
    const {isOffline} = useNetwork();
    const {singleExecution} = useSingleExecution();
    const {isBetaEnabled} = usePermissions();
    const {canWrite, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const [hasConnectionsDataBeenFetched] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policyID}`);
    const [setupFlowAttempt, setSetupFlowAttempt] = useState(0);
    const [hasStartedCopy, setHasStartedCopy] = useState(false);

    const connectionName = isMergeConnectionParam(connectionNameParam) ? connectionNameParam : undefined;
    const providerSlug = connectionName && isMergeProviderSlug(connectionName, providerSlugParam) ? providerSlugParam : undefined;
    const provider = connectionName && providerSlug ? getMergeProvider(connectionName, providerSlug) : undefined;
    const [reusablePolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => (connectionName && providerSlug ? reusableMergePoliciesSelector(policies, policyID, connectionName, providerSlug) : []),
    });

    // A workspace that isn't active has no connections until they are fetched, and acting before then could skip the replacement confirmation.
    // A failed fetch settles the flag to false, which stops the wait the same way withPolicyConnections does, so the chooser isn't stranded.
    const isConnectionDataPending = typeof hasConnectionsDataBeenFetched !== 'boolean';
    useEffect(() => {
        if (isOffline || !connectionName || !isConnectionDataPending) {
            return;
        }
        if (connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR) {
            openPolicyHRPage(policyID);
            return;
        }
        openPolicyRecruitingPage(policyID);
    }, [connectionName, isConnectionDataPending, isOffline, policyID]);

    // A workspace holds one provider per category, so a Gusto or Zenefits connection counts as well
    const isAlreadyConnected = !!connectionName && CONNECTION_CONFIG[connectionName].connectionNames.some((name) => !!policy?.connections?.[name]);

    // An unreleased provider is open only to its beta, the same as on the Connections page
    const isProviderUnavailable = !!provider?.beta && !isBetaEnabled(provider.beta);

    // A new connection lands in Onyx while its setup flow is still open, and a copy lands it at once, so neither may block the page before it closes
    const shouldBeBlocked = !connectionName || !providerSlug || !provider || isProviderUnavailable || (isAlreadyConnected && setupFlowAttempt === 0 && !hasStartedCopy);

    // The web setup opens in another tab and never reports back, so the new connection landing here is the only sign it finished
    useEffect(() => {
        if (getPlatform() !== CONST.PLATFORM.WEB || setupFlowAttempt === 0 || !isAlreadyConnected) {
            return;
        }
        Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID));
    }, [isAlreadyConnected, policyID, setupFlowAttempt]);

    const goBackToConnections = () => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID));

    const startConnection = (source?: {policyID: string; connections: Policy['connections']}) => {
        if (!connectionName || !providerSlug || isOffline || isConnectionDataPending || isAlreadyConnected) {
            return;
        }
        if (!canWrite) {
            showReadOnlyModal();
            return;
        }

        enablePolicyFeatureForConnection(policy, CONNECTION_CONFIG[connectionName].featureName);
        if (!source) {
            setSetupFlowAttempt((attempt) => attempt + 1);
            return;
        }

        // The copy starts without the source's groups or filters, so the Connections page shows it as needing setup
        setHasStartedCopy(true);
        copyExistingPolicyConnection(source.policyID, policyID, connectionName, source.connections);
        goBackToConnections();
    };

    const providerDisplayName = provider?.displayName ?? '';
    const isActionDisabled = isOffline || isConnectionDataPending;
    const createNewConnectionItem: MenuItemWithLink = {
        key: 'createNewConnection',
        title: translate('workspace.common.createNewConnection'),
        icon: icons.Plus,
        disabled: isActionDisabled,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CREATE_NEW_CONNECTION,
        onPress: () => startConnection(),
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MORE_FEATURES}
            shouldBeBlocked={shouldBeBlocked}
            fullPageNotFoundViewProps={{onBackButtonPress: goBackToConnections}}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                shouldShowOfflineIndicatorInWideScreen
                testID="ConnectionsMergeExistingPage"
            >
                {setupFlowAttempt > 0 && !!connectionName && !!providerSlug && (
                    <ConnectToMergeFlow
                        key={setupFlowAttempt}
                        setupLink={getMergeSetupLink(policyID, providerSlug, CONNECTION_CONFIG[connectionName].mergeCategory)}
                        title={translate(CONNECTION_CONFIG[connectionName].title)}
                        onDone={goBackToConnections}
                    />
                )}
                <Header>
                    <Header.BackButton onPress={goBackToConnections} />
                    <Header.Title title={translate('workspace.common.existingConnections')} />
                </Header>
                <ScrollView
                    contentContainerStyle={styles.pt3}
                    addBottomSafeAreaPadding
                >
                    {(reusablePolicies ?? []).map((reusablePolicy) => (
                        <CopyExistingConnectionRow
                            key={reusablePolicy.policyID}
                            policy={{id: reusablePolicy.policyID, name: reusablePolicy.policyName}}
                            source={reusablePolicy.avatarURL || getDefaultWorkspaceAvatar(reusablePolicy.policyName)}
                            description={
                                reusablePolicy.successfulDate
                                    ? translate('workspace.common.lastSyncDate', providerDisplayName, datetimeToRelative(reusablePolicy.successfulDate))
                                    : providerDisplayName
                            }
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_COPY_EXISTING_CONNECTION}
                            isDisabled={isActionDisabled}
                            onPress={singleExecution(() => startConnection({policyID: reusablePolicy.policyID, connections: reusablePolicy.connections}))}
                        />
                    ))}
                    <MenuItemList
                        menuItems={[createNewConnectionItem]}
                        shouldUseSingleExecution
                    />
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default ConnectionsMergeExistingPage;
