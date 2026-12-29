import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import FocusTrapExtraContainersContext from '@components/FocusTrap/FocusTrapExtraContainersContext';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import ImportedFromAccountingSoftware from '@components/ImportedFromAccountingSoftware';
import ScreenWrapper from '@components/ScreenWrapper';
import type {WorkspaceVendorTableRowData} from '@components/Tables/WorkspaceVendorsTable';
import WorkspaceVendorsTable from '@components/Tables/WorkspaceVendorsTable';

import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useFilteredSelection from '@hooks/useFilteredSelection';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {clearVendorErrors, isOptimisticVendorID, openPolicyVendorsPage, setPolicyVendorsEnabled} from '@libs/actions/Policy/Vendor';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canCreatePolicyVendor, getActiveVendorMatchingIntegration, getDefaultVendorID, hasVendorFeature, isDefaultVendor as isDefaultVendorUtil, sortVendors} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PolicyVendors} from '@src/types/onyx';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useContext, useEffect, useState} from 'react';
import {View} from 'react-native';

type UseVendorBulkActionOptionsParams = {
    policyID: string;
    selectedVendorKeys: ReadonlySet<string>;
    policyVendors?: OnyxEntry<PolicyVendors>;
    defaultVendorID?: string;
    onClearSelection: () => void;
};

function useVendorBulkActionOptions({policyID, selectedVendorKeys, policyVendors, defaultVendorID, onClearSelection}: UseVendorBulkActionOptionsParams) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Close']);
    const policyData = usePolicyData(policyID);
    const {isBetaEnabled} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);

    const options: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> = [];
    const selectedVendorIDs = Array.from(selectedVendorKeys);
    const disabledVendors = selectedVendorIDs.filter((id) => !policyVendors?.[id]?.enabled);
    if (disabledVendors.length > 0) {
        options.push({
            icon: icons.Checkmark,
            text: translate(disabledVendors.length === 1 ? 'workspace.vendors.enableVendor' : 'workspace.vendors.enableVendors'),
            value: CONST.POLICY.BULK_ACTION_TYPES.ENABLE,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.VENDORS.BULK_ACTIONS.ENABLE,
            onSelected: () => {
                onClearSelection();
                setPolicyVendorsEnabled({
                    policyID,
                    vendorIDs: disabledVendors,
                    enabled: true,
                    policyVendors,
                    policyData,
                    isVendorMatchingBetaEnabled,
                });
            },
        });
    }

    const vendorsToDisable = selectedVendorIDs.filter((id) => policyVendors?.[id]?.enabled && id !== defaultVendorID);
    if (vendorsToDisable.length > 0) {
        options.push({
            icon: icons.Close,
            text: translate(vendorsToDisable.length === 1 ? 'workspace.vendors.disableVendor' : 'workspace.vendors.disableVendors'),
            value: CONST.POLICY.BULK_ACTION_TYPES.DISABLE,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.VENDORS.BULK_ACTIONS.DISABLE,
            onSelected: () => {
                onClearSelection();
                setPolicyVendorsEnabled({
                    policyID,
                    vendorIDs: vendorsToDisable,
                    enabled: false,
                    policyVendors,
                    policyData,
                    isVendorMatchingBetaEnabled,
                });
            },
        });
    }

    return options;
}

type VendorBulkActionsButtonProps = {
    /** The actions the selected vendors support, built by the page so the floating bar offers the same list */
    options: ReturnType<typeof useVendorBulkActionOptions>;

    /** How many vendor rows the actions apply to */
    selectedVendorsCount: number;
};

function VendorBulkActions({options, selectedVendorsCount}: VendorBulkActionsButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    return (
        <ButtonWithDropdownMenu
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            onPress={() => null}
            shouldAlwaysShowDropdownMenu
            size={CONST.BUTTON_SIZE.MEDIUM}
            customText={translate('workspace.common.selected', {count: selectedVendorsCount})}
            options={options}
            isSplitButton={false}
            style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
            isDisabled={selectedVendorsCount === 0 || options.length === 0}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.VENDORS.BULK_ACTIONS_DROPDOWN}
            testID="WorkspaceVendorsPage-header-dropdown-menu-button"
        />
    );
}

VendorBulkActions.displayName = 'VendorBulkActions';

type WorkspaceVendorsPageProps = WithPolicyConnectionsProps & PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.VENDORS>;

function WorkspaceVendorsPage({policy, route}: WorkspaceVendorsPageProps) {
    const {policyID} = route.params;
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isBetaEnabled} = usePermissions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const {canWrite: canWriteVendors, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.VENDORS);
    const canCreateVendor = canWriteVendors && canCreatePolicyVendor(policy, currentUserPersonalDetails.email);

    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`);
    const policyData = usePolicyData(policyID);
    const [selectedVendorKeys, setSelectedVendorKeys] = useFilteredSelection(policyVendors, (vendor) => !!vendor && !isOptimisticVendorID(vendor.externalID));
    const parentFocusTrapContainers = useContext(FocusTrapExtraContainersContext);
    const [tooltipElement, setTooltipElement] = useState<HTMLElement | null>(null);

    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.vendors');

    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const isFeatureAvailable = hasVendorFeature(policy, isVendorMatchingBetaEnabled);

    // Stale sessions may never have received the policyVendors_ collection, so fetch it if missing.
    const fetchVendors = () => {
        if (!isFeatureAvailable) {
            return;
        }
        openPolicyVendorsPage(policyID);
    };

    const {isOffline} = useNetwork({onReconnect: fetchVendors});

    useEffect(() => {
        fetchVendors();
        // Run only on mount because reconnect re-fetches are handled by useNetwork above.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const connectedIntegration = getActiveVendorMatchingIntegration(policy);
    const currentConnectionName = connectedIntegration ? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectedIntegration] : undefined;
    const defaultVendorID = getDefaultVendorID(policy, connectedIntegration);

    const clearTableSelection = () => {
        setSelectedVendorKeys((prev) => (prev.size > 0 ? new Set() : prev));
    };

    useCleanupSelectedOptions(clearTableSelection);

    useSearchBackPress({
        onClearSelection: clearTableSelection,
        onNavigationCallBack: () => Navigation.goBack(),
    });

    const handleVendorToggle = (enabled: boolean, vendorID: string) => {
        if (isOptimisticVendorID(vendorID)) {
            return;
        }
        if (!canWriteVendors) {
            showReadOnlyModal();
            return;
        }

        if (!enabled && vendorID === defaultVendorID) {
            return;
        }

        setPolicyVendorsEnabled({
            policyID,
            vendorIDs: [vendorID],
            enabled,
            policyVendors,
            policyData,
            isVendorMatchingBetaEnabled,
        });
    };

    const sortedVendors = sortVendors(
        Object.entries(policyVendors ?? {}).map(([vendorKey, vendor]) => ({...vendor, vendorKey})),
        localeCompare,
    );

    const vendorRows: WorkspaceVendorTableRowData[] = sortedVendors.map((vendor) => {
        const isDefaultVendor = isDefaultVendorUtil(vendor.vendorKey, vendor.externalID, defaultVendorID ? `${defaultVendorID}` : undefined);
        const isDefaultVendorLocked = vendor.enabled && isDefaultVendor;
        const isOptimisticVendor = isOptimisticVendorID(vendor.vendorKey);
        const isLocked = isDefaultVendorLocked || !canWriteVendors || isOptimisticVendor;

        return {
            keyForList: vendor.vendorKey,
            name: vendor.name,
            enabled: vendor.enabled,
            disabled: isOptimisticVendor,
            isLocked,
            isDefaultVendorLocked: isDefaultVendorLocked && canWriteVendors,
            origin: vendor.origin,
            errors: vendor.errors ?? undefined,
            pendingAction: vendor.pendingAction,
            action: () => {
                // Pending optimistic vendors do not have a confirmed external ID yet, so avoid opening a details URL that disappears on sync.
                if (isOptimisticVendor) {
                    return;
                }
                Navigation.navigate(ROUTES.WORKSPACE_VENDOR_DETAILS.getRoute(policyID, vendor.vendorKey));
            },
            onToggleEnabled: (enabled: boolean) => handleVendorToggle(enabled, vendor.vendorKey),
            dismissError: () => clearVendorErrors(policyID, vendor.vendorKey),
        };
    });

    const focusTrapExtraContainers = tooltipElement ? [...parentFocusTrapContainers, tooltipElement] : parentFocusTrapContainers;

    const headerContent = currentConnectionName ? (
        <View style={[styles.ph5, styles.pb5, styles.pt3, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
            <ImportedFromAccountingSoftware
                policyID={policyID}
                currentConnectionName={currentConnectionName}
                connectedIntegration={connectedIntegration}
                translatedText={translate('workspace.vendors.managedInAccountingSoftware')}
            />
        </View>
    ) : undefined;

    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;
    // The wide layout offers these actions in the floating bar over the table instead, so its header keeps the
    // page's own buttons no matter what is selected.
    const canShowBulkActions = canWriteVendors && selectionModeHeader;
    const vendorBulkActionOptions = useVendorBulkActionOptions({policyID, selectedVendorKeys, policyVendors, defaultVendorID, onClearSelection: clearTableSelection});
    const isLoading = !isOffline && policyVendors === undefined;

    const addVendorButton = canCreateVendor ? (
        <Button
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            onPress={() => Navigation.navigate(ROUTES.WORKSPACE_VENDOR_CREATE.getRoute(policyID))}
            style={shouldDisplayButtonsInSeparateLine ? [styles.flexGrow1, styles.mb3] : undefined}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.VENDORS.ADD_VENDOR_BUTTON}
        >
            <Button.Icon src={icons.Plus} />
            <Button.Text>{translate('workspace.vendors.addVendor')}</Button.Text>
        </Button>
    ) : null;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.VENDORS}
            shouldBeBlocked={!isFeatureAvailable}
        >
            <FocusTrapExtraContainersContext.Provider value={focusTrapExtraContainers}>
                <ScreenWrapper
                    enableEdgeToEdgeBottomSafeAreaPadding
                    shouldEnableMaxHeight
                    style={[styles.defaultModalContainer]}
                    testID="WorkspaceVendorsPage"
                    shouldShowOfflineIndicatorInWideScreen
                    offlineIndicatorStyle={styles.mtAuto}
                >
                    <HeaderCentralPane
                        isHeadline={!selectionModeHeader}
                        title={selectionModeHeader ? translate('common.selectMultiple') : translate('workspace.common.vendors')}
                        onBackButtonPress={() => {
                            if (isMobileSelectionModeEnabled) {
                                clearTableSelection();
                                turnOffMobileSelectionMode();
                                return;
                            }
                            Navigation.goBack();
                        }}
                    >
                        {!shouldDisplayButtonsInSeparateLine && canShowBulkActions && (
                            <VendorBulkActions
                                options={vendorBulkActionOptions}
                                selectedVendorsCount={selectedVendorKeys.size}
                            />
                        )}
                        {!shouldDisplayButtonsInSeparateLine && !canShowBulkActions && addVendorButton}
                    </HeaderCentralPane>
                    {shouldDisplayButtonsInSeparateLine && canShowBulkActions && (
                        <View style={[styles.pl5, styles.pr5]}>
                            <VendorBulkActions
                                options={vendorBulkActionOptions}
                                selectedVendorsCount={selectedVendorKeys.size}
                            />
                        </View>
                    )}
                    {shouldDisplayButtonsInSeparateLine && !canShowBulkActions && !!addVendorButton && <View style={[styles.pl5, styles.pr5]}>{addVendorButton}</View>}

                    {isLoading && (
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                            style={[styles.flex1]}
                        />
                    )}

                    {!isLoading && (
                        <WorkspaceVendorsTable
                            policyID={policyID}
                            connectedIntegration={connectedIntegration}
                            vendors={vendorRows}
                            selectionEnabled={canWriteVendors}
                            selectedKeys={selectedVendorKeys}
                            onRowSelectionChange={setSelectedVendorKeys}
                            onTooltipElementChange={setTooltipElement}
                            headerComponent={headerContent}
                            bulkActionOptions={canWriteVendors && vendorBulkActionOptions.length > 0 ? vendorBulkActionOptions : undefined}
                        />
                    )}
                </ScreenWrapper>
            </FocusTrapExtraContainersContext.Provider>
        </AccessOrNotFoundWrapper>
    );
}

WorkspaceVendorsPage.displayName = 'WorkspaceVendorsPage';

export default withPolicyConnections(WorkspaceVendorsPage);
