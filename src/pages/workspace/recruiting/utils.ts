import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {getMergeSetupLink} from '@libs/actions/connections/merge';
import {isATSWaitlistIntegration} from '@libs/IntegrationWaitlistUtils';
import {getMergeFinalApproverDisplayName, hasMergeAuthenticationError} from '@libs/merge/MergeUtils';
import {getConnectedATSProvider, getMergeATSApprovalMode, getMergeATSApproverField, isMergeATSCompleteSetupNeeded} from '@libs/merge/RecruitingUtils';

import type {MergeProviderCardDescriptor, MergeProviderConfigRow} from '@pages/workspace/merge/types';

import CONST from '@src/CONST';
import MERGE_ATS_PROVIDERS from '@src/CONST/MERGE_ATS_PROVIDERS';
import type {MergeATSProviderEntry, MergeATSProviderSlug} from '@src/CONST/MERGE_ATS_PROVIDERS';
import ROUTES from '@src/ROUTES';
import type {Beta} from '@src/types/onyx';
import type Policy from '@src/types/onyx/Policy';
import type {MergeATSApproverField} from '@src/types/onyx/Policy';
import type IconAsset from '@src/types/utils/IconAsset';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxEntry} from 'react-native-onyx';

type GetRecruitingCardsParams = {
    policy: OnyxEntry<Policy>;
    policyEmployeePersonalDetails: PersonalDetailsByLogin;
    policyID: string;
    icons: Record<'Download', IconAsset>;
    translate: LocaleContextProps['translate'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    isBetaEnabled: (beta: Beta) => boolean;
};

function getApproverFieldName(approverField: MergeATSApproverField | undefined, translate: LocaleContextProps['translate']): string | undefined {
    switch (approverField) {
        case CONST.MERGE.ATS_APPROVER_FIELD.RECRUITER:
            return translate('workspace.recruiting.approverFields.recruiter');
        case CONST.MERGE.ATS_APPROVER_FIELD.HIRING_MANAGER:
            return translate('workspace.recruiting.approverFields.hiringManager');
        case CONST.MERGE.ATS_APPROVER_FIELD.RECRUITING_COORDINATOR:
            return translate('workspace.recruiting.approverFields.recruitingCoordinator');
        default:
            return undefined;
    }
}

function getApproverFieldLabel(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate']): string {
    return getApproverFieldName(getMergeATSApproverField(policy), translate) ?? translate('workspace.merge.notSet');
}

function getDefaultApproverLabel(
    policy: OnyxEntry<Policy>,
    policyEmployeePersonalDetails: PersonalDetailsByLogin,
    translate: LocaleContextProps['translate'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    const config = policy?.connections?.merge_ats?.config;
    const approvalMode = getMergeATSApprovalMode(policy);

    if (approvalMode === CONST.MERGE.APPROVAL_MODE.BASIC || approvalMode === CONST.MERGE.APPROVAL_MODE.ADVANCED) {
        const approver = getMergeFinalApproverDisplayName(config?.finalApprover, policyEmployeePersonalDetails, translate, formatPhoneNumber);

        if (approvalMode === CONST.MERGE.APPROVAL_MODE.BASIC) {
            return `${translate('workspace.merge.approvalModes.basic')} • ${approver}`;
        }

        return `${translate('workspace.merge.approvalModes.advanced')} • ${getApproverFieldLabel(policy, translate)}${approver ? ` -> ${approver}` : ''}`;
    }

    if (approvalMode === CONST.MERGE.APPROVAL_MODE.CUSTOM) {
        return translate('workspace.merge.approvalModes.custom');
    }

    return translate('workspace.merge.notSet');
}

function getRecruitingCardState(policy: OnyxEntry<Policy>, mergeSlug: MergeATSProviderSlug) {
    const connectedProvider = getConnectedATSProvider(policy);
    const isConnected = connectedProvider?.mergeSlug === mergeSlug;

    if (!isConnected) {
        return {isConnected: false, isSyncInProgress: false, isInitialSyncInProgress: false, hasError: false, needsReconnect: false} as const;
    }

    const lastSync = policy?.connections?.merge_ats?.lastSync;
    const isSyncInProgress = lastSync?.syncStatus === CONST.MERGE.SYNC_STATUS.SYNCING;
    const hasError = lastSync?.syncStatus === CONST.MERGE.SYNC_STATUS.FAILED;

    return {
        isConnected: true,
        isSyncInProgress,
        isInitialSyncInProgress: isSyncInProgress && lastSync?.syncType === CONST.MERGE.SYNC_TYPE.INITIAL,
        hasError,
        needsReconnect: hasMergeAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS),
        lastSyncErrorMessage: hasError ? lastSync?.errorMessage : undefined,
        successfulDate: lastSync?.successfulDate,
    };
}

function getConfigRows(
    policy: OnyxEntry<Policy>,
    policyID: string,
    policyEmployeePersonalDetails: PersonalDetailsByLogin,
    icons: Record<'Download', IconAsset>,
    translate: LocaleContextProps['translate'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): MergeProviderConfigRow[] {
    const config = policy?.connections?.merge_ats?.config;

    const rows: MergeProviderConfigRow[] = [
        {
            field: 'filters',
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CONFIG_ROW.RECRUITING_FILTERS,
            icon: icons.Download,
            title: translate('workspace.recruiting.importSettings'),
            shouldRenderAsMenuItem: true,
            route: ROUTES.WORKSPACE_RECRUITING_MERGE_IMPORT_SETTINGS.getRoute(policyID),
            pendingAction: config?.pendingFields?.filters,
            errors: config?.errorFields?.filters,
        },
        {
            field: 'approvalMode',
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CONFIG_ROW.RECRUITING_APPROVAL_MODE,
            description: translate('workspace.recruiting.defaultApprover'),
            title: getDefaultApproverLabel(policy, policyEmployeePersonalDetails, translate, formatPhoneNumber),
            numberOfLinesTitle: 2,
            route: ROUTES.WORKSPACE_RECRUITING_MERGE_APPROVAL_MODE.getRoute(policyID),
            pendingAction: config?.pendingFields?.approvalMode,
            errors: config?.errorFields?.approvalMode,
        },
    ];

    return rows;
}

function getRecruitingCards({policy, policyEmployeePersonalDetails, policyID, icons, translate, formatPhoneNumber, isBetaEnabled}: GetRecruitingCardsParams): MergeProviderCardDescriptor[] {
    return ObjectUtils.typedKeys(MERGE_ATS_PROVIDERS).flatMap((slug) => {
        const providerEntry: MergeATSProviderEntry = MERGE_ATS_PROVIDERS[slug];
        const state = getRecruitingCardState(policy, slug);
        const isCopyPending = state.isConnected && !!policy?.connections?.merge_ats?.config?.pendingFields?.integration;
        const needsSetup = state.isConnected && !state.needsReconnect && !isCopyPending && isMergeATSCompleteSetupNeeded(policy);

        // An unreleased provider stays connectable for beta users and for workspaces that already connected it.
        const canConnect = !providerEntry.beta || isBetaEnabled(providerEntry.beta) || state.isConnected;
        if (!canConnect && !isATSWaitlistIntegration(slug)) {
            return [];
        }

        const card: MergeProviderCardDescriptor = {
            key: `merge_ats_${slug}`,
            waitlistIntegration: !canConnect && isATSWaitlistIntegration(slug) ? slug : undefined,
            category: CONST.POLICY.CONNECTIONS.CATEGORY.RECRUITING,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS,
            mergeSlug: slug,
            displayName: providerEntry.displayName,
            icon: providerEntry.iconUrl,
            setupLink: getMergeSetupLink(policyID, slug, CONST.MERGE.CATEGORY.ATS),
            completeSetupRoute: needsSetup ? ROUTES.WORKSPACE_RECRUITING_MERGE_IMPORT_SETTINGS.getRoute(policyID) : undefined,
            configRows:
                state.isConnected && !state.needsReconnect && !isCopyPending ? getConfigRows(policy, policyID, policyEmployeePersonalDetails, icons, translate, formatPhoneNumber) : [],
            ...state,
            isSyncInProgress: state.isSyncInProgress || isCopyPending,
        };

        return [card];
    });
}

export {getApproverFieldName, getRecruitingCards};
