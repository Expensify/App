/** Shares setting selection between copy and duplicate so dependencies stay consistent. */
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ListItem} from '@components/SelectionList/types';

import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {openDuplicatePolicyPage} from '@libs/actions/Policy/Policy';
import {
    areAllTargetsAccountingCompatible,
    areAllTargetsCompatibleForAccountingPart,
    FEATURE_ROWS,
    getReceiptPartnersCopySettingsDescription,
    getTimeTrackingCopySettingsDescription,
    hasAutomaticJoiningToCopy,
    hasCurrencyConflictWithAnyTarget,
    isCopyPolicySettingsPartEnabledOnSource,
    hasTravelEntity,
    isCurrencyBlockedByTargetBA,
    needsCurrencyForWorkflows,
} from '@libs/CopyPolicySettingsUtils';
import {arePolicyRulesEnabled, createFilteredMemberCountSelector, getDistanceRateCustomUnit, getPerDiemCustomUnit, isCollectPolicy, isInvoiceFieldsEnabled} from '@libs/PolicyUtils';
import {formatAddressToString} from '@libs/ReportActionsUtils';

import {getAllValidConnectedIntegration, getWorkflowRules, getWorkspaceRules} from '@pages/workspace/duplicate/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {isFromPublicDomainSelector} from '@selectors/Account';
import {createExpenseDefaultRuleCountSelector} from '@selectors/Rule';
import {useEffect, useState} from 'react';

import useConfirmModal from './useConfirmModal';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import {usePersonalDetailsByLogins} from './usePersonalDetailByLogin';
import {useAllPersonalDetails} from './usePersonalDetails';
import useRulesPrefetch from './useRulesPrefetch';

/** Coding IDs must match the target accounting connection unless Accounting is also copied. */
const CODING_PARTS_TIED_TO_CONNECTION = ['categories', 'tags', 'reports', 'taxes'] as const satisfies readonly Part[];

const isCodingPart = (part: Part): boolean => (CODING_PARTS_TIED_TO_CONNECTION as readonly Part[]).includes(part);

type FeatureListItem = ListItem & {
    keyForList: Part;
};

function usePolicyCopySettingsSelection(
    sourcePolicy: Policy | undefined,
    targetPolicies: Array<Policy | undefined>,
    {initialParts, isNewPolicy = false, newPolicyCurrency = CONST.CURRENCY.USD}: {initialParts?: readonly Part[]; isNewPolicy?: boolean; newPolicyCurrency?: string} = {},
) {
    const targets: Array<Policy | undefined> = isNewPolicy
        ? [{id: '', name: '', owner: '', role: CONST.POLICY.ROLE.ADMIN, type: sourcePolicy?.type ?? CONST.POLICY.TYPE.TEAM, outputCurrency: newPolicyCurrency}]
        : targetPolicies;
    const sourcePolicyID = sourcePolicy?.id;
    const isCollect = isCollectPolicy(sourcePolicy);
    const {translate, numberFormat} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicyID}`);
    const [codingRulesCount = 0] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: createExpenseDefaultRuleCountSelector(sourcePolicyID)});
    const [isFromPublicDomain] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isFromPublicDomainSelector});
    const {areRulesLoading, haveRulesLoaded} = useRulesPrefetch(sourcePolicyID, !isCollect);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const isCodingCompatible = isNewPolicy || areAllTargetsAccountingCompatible(sourcePolicy, targets);
    const isAccountingPartCompatible = isNewPolicy || areAllTargetsCompatibleForAccountingPart(sourcePolicy, targets);

    // Targets without an address need Overview copied before Travel can be set up.
    const sourceHasAddress = !isEmptyObject(sourcePolicy?.address);
    const hasTargetWithoutAddress = hasTravelEntity(sourcePolicy) && targets.some((policy) => !hasTravelEntity(policy) && isEmptyObject(policy?.address));

    const sourceEmployeePersonalDetails = usePersonalDetailsByLogins(Object.keys(sourcePolicy?.employeeList ?? {}));
    const [memberCount = 0] = useAllPersonalDetails(
        createFilteredMemberCountSelector(sourcePolicy?.employeeList, sourcePolicy?.owner, currentUserPersonalDetails.login, sourceEmployeePersonalDetails),
    );
    const activePolicyCategories = Object.fromEntries(
        Object.entries(policyCategories ?? {}).filter(([, category]) => !!category && category.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
    );
    const categoriesCount = Object.keys(activePolicyCategories).length;
    const totalTags = policyTags
        ? Object.values(policyTags).reduce(
              (sum, tagGroup) => sum + Object.values(tagGroup?.tags ?? {}).filter((tag) => !!tag && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length,
              0,
          )
        : 0;
    const taxesCount = Object.values(sourcePolicy?.taxRates?.taxes ?? {}).filter((tax) => !!tax && tax.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
    const policyFields = Object.values(sourcePolicy?.fieldList ?? {}).filter((field) => !!field && field.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const reportFieldsCount = policyFields.filter((field) => field.target !== CONST.REPORT_FIELD_TARGETS.INVOICE).length;
    const invoiceFieldsCount = policyFields.filter((field) => field.target === CONST.REPORT_FIELD_TARGETS.INVOICE).length;
    const exportLayouts = Object.values(sourcePolicy?.exportLayouts ?? {}).filter((layout) => !!layout && layout.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const legacyRulesCount = [...Object.values(sourcePolicy?.rules?.codingRules ?? {}), ...(sourcePolicy?.rules?.approvalRules ?? []), ...(sourcePolicy?.rules?.expenseRules ?? [])].filter(
        (rule) => !!rule && (!('pendingAction' in rule) || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
    ).length;
    const connectedIntegration = getAllValidConnectedIntegration(sourcePolicy, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES);
    const distanceRatesCount = Object.values(getDistanceRateCustomUnit(sourcePolicy)?.rates ?? {}).filter(
        (rate) => !!rate && rate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    ).length;
    const perDiemRates = getPerDiemCustomUnit(sourcePolicy)?.rates ?? {};
    const perDiemCount = Object.values(perDiemRates).filter((rate) => !!rate && rate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
    const formattedAddress = !isEmptyObject(sourcePolicy) && !isEmptyObject(sourcePolicy.address) ? formatAddressToString(sourcePolicy.address) : '';
    const workflows = getWorkflowRules(sourcePolicy, translate);
    const rules = getWorkspaceRules(sourcePolicy, translate, activePolicyCategories);
    const shouldShowCurrency = isNewPolicy || hasCurrencyConflictWithAnyTarget(sourcePolicy, targets);
    const currencyBlockedByBA = isCurrencyBlockedByTargetBA(sourcePolicy, targets);
    const currencyNeededForWorkflows = needsCurrencyForWorkflows(sourcePolicy, targets);
    const hasOffices = Object.values(sourcePolicy?.officeLocations ?? {}).some((office) => !!office && office.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const hasOverviewContent = !!formattedAddress || !!sourcePolicy?.description || hasOffices || (isNewPolicy && !!sourcePolicy?.rulesDocumentURL);

    const sourceFeatureContext = {
        policy: sourcePolicy,
        hasOverviewContent,
        shouldShowCurrency,
        memberCount,
        hasAutomaticJoiningToCopy: hasAutomaticJoiningToCopy(sourcePolicy, isNewPolicy, isFromPublicDomain),
        categoriesCount,
        totalTags,
        reportFieldsCount,
        taxesCount,
        distanceRatesCount,
        perDiemCount,
        connectedIntegrationCount: connectedIntegration?.length ?? 0,
        hasWorkflowRules: !!workflows?.length,
        hasWorkspaceRules: !!rules?.length && arePolicyRulesEnabled(sourcePolicy, activePolicyCategories),
        codingRulesCount,
        hasInvoiceConfiguration: !!sourcePolicy?.areInvoicesEnabled && (!!sourcePolicy.invoice?.markUp || invoiceFieldsCount > 0 || isInvoiceFieldsEnabled(sourcePolicy)),
        isCollectPolicy: isCollect,
    };

    useEffect(() => {
        if (!sourcePolicyID) {
            return;
        }
        openDuplicatePolicyPage(sourcePolicyID);
    }, [sourcePolicyID]);

    const isPartIncompatible = (part: Part): boolean => {
        if (part === CONST.POLICY.POLICY_FEATURE.ACCOUNTING) {
            return !isAccountingPartCompatible;
        }
        if (isCodingPart(part)) {
            return !isCodingCompatible;
        }
        if (part === 'travel') {
            return hasTargetWithoutAddress && !sourceHasAddress;
        }
        if (part === 'currency') {
            return currencyBlockedByBA;
        }
        return false;
    };

    const availableFeatureRows = FEATURE_ROWS.filter((row) => isCopyPolicySettingsPartEnabledOnSource(row.part, sourceFeatureContext));
    const defaultFeatures = availableFeatureRows.map((row) => row.part);
    const availablePartSet = new Set(defaultFeatures);
    // A timed-out request can still return Merchant rules after the user edits the selection.
    if (isNewPolicy && !isCollect && !haveRulesLoaded && !availablePartSet.has('codingRules')) {
        defaultFeatures.push('codingRules');
    }

    const [selectedFeatures, setSelectedFeatures] = useState<readonly Part[] | null>(null);
    const resolvedSelectedFeatures = selectedFeatures ?? initialParts ?? defaultFeatures;
    const selectedAvailableFeatures = resolvedSelectedFeatures.filter((part) => availablePartSet.has(part) && !isPartIncompatible(part));
    const isAccountingSelected = selectedAvailableFeatures.includes(CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
    const isWorkflowsSelected = selectedAvailableFeatures.includes(CONST.POLICY.POLICY_FEATURE.WORKFLOWS);
    const isOverviewSelected = selectedAvailableFeatures.includes(CONST.POLICY.POLICY_FEATURE.OVERVIEW);

    const isTravelAddressMismatch = (part: Part): boolean => part === 'travel' && hasTargetWithoutAddress && !(isOverviewSelected && sourceHasAddress);
    const shouldSelectCurrency = (part: Part): boolean => part === 'currency' && isWorkflowsSelected && currencyNeededForWorkflows && !currencyBlockedByBA;
    const baseFeatures = isAccountingSelected
        ? Array.from(new Set<Part>([...selectedAvailableFeatures, ...CODING_PARTS_TIED_TO_CONNECTION.filter((part) => availablePartSet.has(part))]))
        : selectedAvailableFeatures;
    const selectedWithAddress = baseFeatures.filter((part) => !isTravelAddressMismatch(part));
    const effectiveSelectedFeatures = shouldSelectCurrency('currency') && !selectedWithAddress.includes('currency') ? [...selectedWithAddress, 'currency' as const] : selectedWithAddress;

    const isFeatureDisabled = (part: Part): boolean =>
        isPartIncompatible(part) || (isAccountingSelected && isCodingPart(part)) || isTravelAddressMismatch(part) || shouldSelectCurrency(part);

    const getSourceDescription = (part: Part): string | undefined => {
        switch (part) {
            case 'currency':
                return sourcePolicy?.outputCurrency ?? undefined;
            case CONST.POLICY.POLICY_FEATURE.OVERVIEW:
                return formattedAddress || undefined;
            case CONST.POLICY.POLICY_FEATURE.MEMBERS:
                return memberCount > 1 ? `${translate('workspace.common.members')}: ${numberFormat(memberCount)}` : undefined;
            case 'reports':
                return reportFieldsCount > 0 ? `${translate('workspace.common.reportFields')}: ${numberFormat(reportFieldsCount)}` : exportLayouts.map((layout) => layout.name).join(', ');
            case CONST.POLICY.POLICY_FEATURE.ACCOUNTING:
                return connectedIntegration?.length ? connectedIntegration.map((name) => CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[name]).join(', ') : undefined;
            case CONST.POLICY.POLICY_FEATURE.CATEGORIES:
                return categoriesCount > 0 ? `${translate('workspace.common.categories')}: ${numberFormat(categoriesCount)}` : undefined;
            case CONST.POLICY.POLICY_FEATURE.TAGS:
                return totalTags > 0 ? `${translate('workspace.common.tags')}: ${numberFormat(totalTags)}` : undefined;
            case CONST.POLICY.POLICY_FEATURE.TAXES:
                return taxesCount > 0 ? `${translate('workspace.common.taxes')}: ${numberFormat(taxesCount)}` : undefined;
            case CONST.POLICY.POLICY_FEATURE.WORKFLOWS:
                return workflows?.join(', ');
            case CONST.POLICY.POLICY_FEATURE.RULES:
                return rules?.length ? `${rules.length} ${translate('workspace.common.workspace')} ${translate('workspace.common.rules')}: ${rules.join(', ')}` : undefined;
            case 'codingRules':
                return translate('workspace.duplicateWorkspace.merchantRulesCount', {count: codingRulesCount || legacyRulesCount});
            case 'distanceRates':
                return distanceRatesCount > 0 ? `${translate('iou.rates')}: ${numberFormat(distanceRatesCount)}` : undefined;
            case 'perDiem':
                return perDiemCount > 0 ? `${translate('workspace.common.perDiem')}: ${numberFormat(perDiemCount)}` : undefined;
            case 'timeTracking':
                return getTimeTrackingCopySettingsDescription(sourcePolicy, translate);
            case 'receiptPartners':
                return getReceiptPartnersCopySettingsDescription(sourcePolicy, translate);
            case 'invoices': {
                if (invoiceFieldsCount) {
                    return `${translate('workspace.common.invoiceFields')}: ${numberFormat(invoiceFieldsCount)}`;
                }
                const markUp = sourcePolicy?.invoice?.markUp;
                return markUp === undefined ? undefined : translate('violations.invoiceMarkup', markUp);
            }
            default:
                return undefined;
        }
    };

    const isAccountingMismatch = (part: Part): boolean => {
        if (part === CONST.POLICY.POLICY_FEATURE.ACCOUNTING) {
            return !isAccountingPartCompatible;
        }
        // Copying Accounting resolves the connection mismatch.
        if (isAccountingSelected) {
            return false;
        }
        return !isCodingCompatible && isCodingPart(part);
    };

    const getAlternateText = (part: Part): string | undefined => {
        if (isTravelAddressMismatch(part)) {
            return translate('workspace.copyPolicySettings.selectSettings.travelAddressMismatch');
        }
        if (part === 'currency' && currencyBlockedByBA) {
            return translate('workspace.copyPolicySettings.selectSettings.currencyBlockedByBankAccount');
        }
        if (isAccountingMismatch(part)) {
            return translate('workspace.copyPolicySettings.selectSettings.accountingMismatch', {
                part: translate(FEATURE_ROWS.find((row) => row.part === part)?.labelKey ?? 'workspace.common.accounting'),
            });
        }
        return getSourceDescription(part);
    };

    const listItems: FeatureListItem[] = availableFeatureRows.map((row) => {
        const isDisabled = isFeatureDisabled(row.part);
        const isSelected = effectiveSelectedFeatures.includes(row.part);
        const alternateText = getAlternateText(row.part);

        return {
            text: translate(row.labelKey),
            keyForList: row.part,
            isSelected,
            isDisabled,
            isDisabledCheckbox: isDisabled,
            alternateText: alternateText?.trim().replace(/,\s*$/, ''),
        };
    });

    const selectableFeatures: Part[] = availableFeatureRows.filter((row) => !isFeatureDisabled(row.part)).map((row) => row.part);

    const isMembersPart = (part: Part) => part === CONST.POLICY.POLICY_FEATURE.MEMBERS;

    const confirmCopyMembers = () => {
        const targetNames = targets.map((policy) => policy?.name).filter((name): name is string => !!name);
        const prompt = translate('workspace.copyPolicySettings.confirmMembers.prompt', {count: targets.length, targetWorkspaceName: targetNames.at(0) ?? ''});

        return showConfirmModal({
            id: 'copyPolicySettingsConfirmMembers',
            title: translate('workspace.copyPolicySettings.confirmMembers.title'),
            prompt,
            confirmText: translate('common.confirm'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => result.action === ModalActions.CONFIRM);
    };

    const toggleFeature = (item: FeatureListItem) => {
        const part = item.keyForList;
        if (isFeatureDisabled(part)) {
            return;
        }
        const isSelected = resolvedSelectedFeatures.includes(part);
        // Copying members replaces the target workspace's existing members, so confirm before selecting it.
        if (isNewPolicy || isSelected || !isMembersPart(part)) {
            setSelectedFeatures((prev) => {
                const current = prev ?? resolvedSelectedFeatures;
                if (!isSelected) {
                    return [...current, part];
                }
                const partsToRemove: Part[] = [part];
                if (part === 'overview' && hasTargetWithoutAddress) {
                    partsToRemove.push('travel');
                }
                return current.filter((selectedPart) => !partsToRemove.includes(selectedPart));
            });
            return;
        }
        confirmCopyMembers().then((isConfirmed) => {
            if (!isConfirmed) {
                return;
            }
            setSelectedFeatures((prev) => [...(prev ?? resolvedSelectedFeatures), part]);
        });
    };

    const toggleAll = () => {
        const allSelected = selectableFeatures.every((part) => effectiveSelectedFeatures.includes(part));
        if (allSelected) {
            setSelectedFeatures([]);
            return;
        }
        // Select all adds Overview too, so evaluate Travel against that proposed selection, not the current one.
        const bulkSelectableFeatures = defaultFeatures.filter((part) => !isPartIncompatible(part));
        const nextSelection = Array.from(new Set([...selectedAvailableFeatures, ...bulkSelectableFeatures]));
        const isAddingMembers = !isNewPolicy && selectableFeatures.some(isMembersPart) && !selectedAvailableFeatures.some(isMembersPart);
        if (!isAddingMembers) {
            setSelectedFeatures(nextSelection);
            return;
        }
        confirmCopyMembers().then((isConfirmed) => {
            setSelectedFeatures(isConfirmed ? nextSelection : nextSelection.filter((part) => !isMembersPart(part)));
        });
    };

    const confirmWorkflowsWithoutMembers = (continueCopy: () => void) => {
        // Workflow approvers are replaced when their members are not copied. A single member source has no other approvers to lose.
        if (
            !isWorkflowsSelected ||
            memberCount < 2 ||
            effectiveSelectedFeatures.includes(CONST.POLICY.POLICY_FEATURE.MEMBERS) ||
            !availablePartSet.has(CONST.POLICY.POLICY_FEATURE.MEMBERS)
        ) {
            continueCopy();
            return;
        }
        return showConfirmModal({
            title: translate('common.headsUp'),
            prompt: translate('workspace.copyPolicySettings.confirmWorkflows.description'),
            confirmText: translate('workspace.copyPolicySettings.confirmWorkflows.continue'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            continueCopy();
        });
    };

    return {
        listItems,
        areRulesLoading,
        selectableFeatures,
        effectiveSelectedFeatures,
        availablePartSet,
        isWorkflowsSelected,
        confirmWorkflowsWithoutMembers,
        toggleFeature,
        toggleAll,
        policyCategories,
        policyTags,
        memberCount,
        sourceEmployeePersonalDetails,
    };
}

export default usePolicyCopySettingsSelection;
