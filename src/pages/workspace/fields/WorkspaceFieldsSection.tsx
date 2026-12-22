import ImportedFromAccountingSoftware from '@components/ImportedFromAccountingSoftware';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Section from '@components/Section';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useThemeStyles from '@hooks/useThemeStyles';

import {isConnectionInProgress, isConnectionUnverified} from '@libs/actions/connections';
import {getLatestError} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getConnectedIntegration, isControlPolicy, shouldShowSyncError} from '@libs/PolicyUtils';
import type {PolicyFeature} from '@libs/PolicyUtils';
import {isFailedReportFieldAdd} from '@libs/ReportUtils';
import {getReportFieldTypeTranslationKey, isReportFieldImportedFromIntegration} from '@libs/WorkspaceReportFieldUtils';

import {getCurrentAccountingIntegrationName} from '@pages/workspace/accounting/utils';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearReportFieldErrors, setInitialCreateReportFieldsForm} from '@userActions/Policy/ReportField';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import {authTokenTypeSelector} from '@src/selectors/Session';
import type {Policy, PolicyConnectionName} from '@src/types/onyx';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ListRenderItemInfo} from '@shopify/flash-list';
import type {OnyxEntry} from 'react-native-onyx';

import {FlashList} from '@shopify/flash-list';
import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {View} from 'react-native';

type FieldListValue = NonNullable<Policy['fieldList']>[string];

type FieldListItem = {
    fieldID: string;
    errors: Errors;
    isDisabled: boolean;
    isFailedAdd: boolean;
    keyForList: string;
    pendingAction?: PendingAction;
    rightLabel: string;
    text: string;
};

type WorkspaceFieldsSectionProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    isEnabled: boolean;
    pendingAction?: PendingAction | null;
    fieldFilter: (field: FieldListValue) => boolean;
    titleKey: TranslationPaths;
    subtitleKey: TranslationPaths;
    importedFromAccountingSoftwareKey: TranslationPaths;
    disableTitleKey: TranslationPaths;
    disablePromptKey: TranslationPaths;
    cannotDisableImportedFieldsPromptKey?: TranslationPaths;
    addFieldKey: TranslationPaths;
    createRoute: Route;
    getSettingsRoute: (policyID: string, fieldID: string) => Route;
    upgradeFeatureAlias: string;
    upgradeBackToRoute: Route;
    enableFields: (policyID: string, enabled: boolean) => void;
    openFieldsPage: (policyID: string) => void;
    policyFeature: PolicyFeature;
    syncErrorConnectionNames?: readonly PolicyConnectionName[];
    titleAccessibilityRole?: typeof CONST.ROLE.HEADER;
    switchSentryLabel: SentryLabel;
    rowSentryLabel: SentryLabel;
    addFieldSentryLabel: SentryLabel;
};

function keyExtractor(item: FieldListItem) {
    return item.keyForList;
}

function WorkspaceFieldsSection({
    policy,
    policyID,
    isEnabled,
    pendingAction,
    fieldFilter,
    titleKey,
    subtitleKey,
    importedFromAccountingSoftwareKey,
    disableTitleKey,
    disablePromptKey,
    cannotDisableImportedFieldsPromptKey = 'workspace.reportFields.cannotDisableImportedReportFields',
    addFieldKey,
    createRoute,
    getSettingsRoute,
    upgradeFeatureAlias,
    upgradeBackToRoute,
    enableFields,
    openFieldsPage,
    policyFeature,
    syncErrorConnectionNames,
    titleAccessibilityRole,
    switchSentryLabel,
    rowSentryLabel,
    addFieldSentryLabel,
}: WorkspaceFieldsSectionProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const {cardPadding, cardPaddingHorizontal, cardEdgeToEdge} = useLayoutSpacing();
    const {showConfirmModal} = useConfirmModal();
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const isSyncInProgress = isConnectionInProgress(connectionSyncProgress, policy);
    const syncingAccountingIntegration = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.find((connectionName) => connectionName === connectionSyncProgress?.connectionName);
    const hasSyncError = shouldShowSyncError(policy, isSyncInProgress, syncErrorConnectionNames);
    const connectedIntegration = getConnectedIntegration(policy) ?? syncingAccountingIntegration;
    const isConnectionVerified = connectedIntegration && !isConnectionUnverified(policy, connectedIntegration);
    const currentConnectionName = getCurrentAccountingIntegrationName(policy, translate);
    const fieldList = policy?.fieldList;
    const hasImportedField = Object.values(fieldList ?? {}).some((field) => fieldFilter(field) && isReportFieldImportedFromIntegration(field, policy));
    const {canWrite, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, policyFeature);

    const fetchFields = () => {
        openFieldsPage(policyID);
    };

    const {isOffline} = useNetwork({onReconnect: fetchFields});

    useEffect(() => {
        fetchFields();
    }, [fetchFields]);

    const fields: FieldListItem[] = !fieldList
        ? []
        : Object.values(fieldList)
              .filter(fieldFilter)
              .sort((a, b) => localeCompare(a.name, b.name))
              .map((field) => ({
                  text: field.name,
                  keyForList: String(field.fieldID),
                  fieldID: field.fieldID,
                  pendingAction: field.pendingAction,
                  errors: getLatestError(field.errors ?? undefined),
                  isDisabled: field.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                  isFailedAdd: isFailedReportFieldAdd(field),
                  rightLabel: Str.recapitalize(translate(getReportFieldTypeTranslationKey(field.type ?? CONST.REPORT_FIELD_TYPES.TEXT))),
              }));

    const navigateToFieldSettings = (item: FieldListItem) => {
        // A field that failed to be created doesn't exist on the server, so its settings can't be saved. The user dismisses the error instead.
        if (!canWrite || item.isFailedAdd) {
            return;
        }

        Navigation.navigate(getSettingsRoute(policyID, item.fieldID));
    };

    const renderItem = ({item}: ListRenderItemInfo<FieldListItem>) => (
        <OfflineWithFeedback
            pendingAction={item.pendingAction}
            errors={item.errors}
            errorRowStyles={cardPaddingHorizontal}
            errorRowTextStyles={styles.mv2}
            onClose={() => clearReportFieldErrors(policy, item.fieldID)}
        >
            <MenuItem.Root
                sentryLabel={rowSentryLabel}
                style={cardPaddingHorizontal}
                onPress={!item.isDisabled && !item.isFailedAdd && canWrite ? callIfAuthenticated(() => navigateToFieldSettings(item), session) : undefined}
                linkRoute={item.isFailedAdd ? undefined : getLinkRouteIfAuthenticated(getSettingsRoute(policyID, item.fieldID), session)}
                isDisabled={item.isDisabled}
            >
                <MenuItem.Row>
                    <MenuItem.Content>
                        <MenuItem.Title>{item.text}</MenuItem.Title>
                    </MenuItem.Content>
                    <MenuItem.Trailing>
                        <MenuItem.RightLabel>{item.rightLabel}</MenuItem.RightLabel>
                        {!item.isDisabled && !item.isFailedAdd && canWrite && <MenuItem.Chevron />}
                    </MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItem.Root>
        </OfflineWithFeedback>
    );

    const headerText =
        !hasSyncError && isConnectionVerified && currentConnectionName ? (
            <Text style={[styles.mr5, styles.mt1]}>
                <ImportedFromAccountingSoftware
                    policyID={policyID}
                    currentConnectionName={currentConnectionName}
                    connectedIntegration={connectedIntegration}
                    translatedText={translate(importedFromAccountingSoftwareKey)}
                />
            </Text>
        ) : (
            <Text style={[styles.textNormal, styles.colorMuted, styles.mr5, styles.mt1]}>{translate(subtitleKey)}</Text>
        );

    const switchAccessibilityLabel =
        !hasSyncError && isConnectionVerified && currentConnectionName
            ? `${translate(titleKey)}, ${translate(importedFromAccountingSoftwareKey)} ${currentConnectionName} ${translate('workspace.accounting.settings')}`
            : `${translate(titleKey)}, ${translate(subtitleKey)}`;

    const isLoading = !isOffline && policy === undefined;

    const showImportedFieldsLockedModal = () => {
        if (!hasImportedField) {
            return;
        }

        showConfirmModal({
            title: translate(disableTitleKey),
            prompt: translate(cannotDisableImportedFieldsPromptKey),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    return (
        <Section
            isCentralPane
            containerStyles={cardPadding}
        >
            <ToggleSettingOptionRow
                pendingAction={pendingAction}
                title={translate(titleKey)}
                switchAccessibilityLabel={switchAccessibilityLabel}
                switchSentryLabel={switchSentryLabel}
                subtitle={headerText}
                titleStyle={[styles.textHeadline, styles.cardSectionTitle, styles.accountSettingsSectionTitle, styles.mb1]}
                titleAccessibilityRole={titleAccessibilityRole}
                isActive={isEnabled}
                onToggle={(enabled) => {
                    if (!enabled) {
                        showConfirmModal({
                            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                            title: translate(disableTitleKey),
                            prompt: translate(disablePromptKey),
                            confirmText: translate('common.disable'),
                            cancelText: translate('common.cancel'),
                        }).then((result) => {
                            if (result.action !== ModalActions.CONFIRM) {
                                return;
                            }

                            enableFields(policyID, false);
                        });
                        return;
                    }

                    if (!isControlPolicy(policy)) {
                        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, upgradeFeatureAlias, upgradeBackToRoute));
                        return;
                    }

                    enableFields(policyID, true);
                }}
                disabled={!canWrite || (isEnabled && hasImportedField)}
                disabledAction={withReadOnlyFallback(showImportedFieldsLockedModal)}
                showLockIcon={!canWrite}
                subMenuItems={
                    isEnabled && (
                        <>
                            <View style={[cardEdgeToEdge, styles.mt6]}>
                                {!isLoading && (
                                    <FlashList
                                        data={fields}
                                        renderItem={renderItem}
                                        keyExtractor={keyExtractor}
                                        maintainVisibleContentPosition={{disabled: true}}
                                    />
                                )}
                            </View>
                            {canWrite && (
                                <MenuItemSectionRoot
                                    sentryLabel={addFieldSentryLabel}
                                    onPress={() => {
                                        setInitialCreateReportFieldsForm();
                                        Navigation.navigate(createRoute);
                                    }}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={icons.Plus} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate(addFieldKey)}</MenuItem.Title>
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            )}
                        </>
                    )
                }
            />
        </Section>
    );
}

export default WorkspaceFieldsSection;
export type {WorkspaceFieldsSectionProps};
