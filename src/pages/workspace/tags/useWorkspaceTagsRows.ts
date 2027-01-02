/**
 * Builds the rows of the Workspace tags table.
 *
 * A workspace can have thousands of tags and the page renders on every selection change. The rows are derived here,
 * apart from the other hooks of the page, so React Compiler can keep them until their inputs change.
 *
 * Every argument must keep its identity when the selection changes, or each selection rebuilds all rows.
 * tests/ui/WorkspaceTableRowsSelectionTest.tsx checks that.
 */
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {WorkspaceTagTableRowData} from '@components/Tables/WorkspaceTagsTable';

import useLocalize from '@hooks/useLocalize';
import type usePolicyData from '@hooks/usePolicyData';
import type useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';

import {renameTagInline} from '@libs/actions/Policy/InlineEdit';
import {clearPolicyTagErrors} from '@libs/actions/Policy/Tag';
import {isMakingLastRequiredTagListOptional} from '@libs/OptionsListUtils';
import {getCleanedTagName, getCountOfEnabledTagsOfList} from '@libs/PolicyUtils';
import type {getTagLists} from '@libs/PolicyUtils';
import showInlineEditError from '@libs/showInlineEditError';

import CONST from '@src/CONST';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import type {PolicyTag, PolicyTagList} from './types';

// The pending-switch spinner exists to give feedback while a toggle's optimistic update blocks the JS thread,
// which is only noticeable on very large single-level tag lists. Below this size the toggle is effectively
// instant, so the spinner would just add visual noise — only show it once the list is large enough to lag.
const PENDING_SWITCH_TAG_COUNT_THRESHOLD = 5000;

function getPendingAction(policyTagList: PolicyTagList): PendingAction | undefined {
    if (!policyTagList) {
        return undefined;
    }
    return (policyTagList.pendingAction ?? Object.values(policyTagList.tags ?? {}).some((tag: PolicyTag) => tag.pendingAction)) ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined;
}

/** Tag list names can repeat, so add the unique orderWeight to make each multi-level row key unique. */
function getTagListRowKey(policyTagList: PolicyTagList): string {
    return `${policyTagList.name}-${policyTagList.orderWeight}`;
}

type UseWorkspaceTagsRowsParams = {
    policyData: ReturnType<typeof usePolicyData>;
    policyID: string;
    policyTagLists: ReturnType<typeof getTagLists>;
    isMultiLevelTags: boolean;
    isOffline: boolean;
    canWriteTags: boolean;

    /** `undefined` while the approver column is hidden */
    approverEmailByTagName: Record<string, string> | undefined;

    employeePersonalDetails: PersonalDetailsByLogin;
    isVendorMatchingBetaEnabled: boolean | undefined;
    getReviewWorkspaceSettingsTaskCompletion: ReturnType<typeof useReviewWorkspaceSettingsTaskCompletion>;
    navigateToTagSettings: (tagValue: string, orderWeight?: number) => void;
    toggleTagEnabled: (enabled: boolean, tag: PolicyTag) => void;
};

function useWorkspaceTagsRows({
    policyData,
    policyID,
    policyTagLists,
    isMultiLevelTags,
    isOffline,
    canWriteTags,
    approverEmailByTagName,
    employeePersonalDetails,
    isVendorMatchingBetaEnabled,
    getReviewWorkspaceSettingsTaskCompletion,
    navigateToTagSettings,
    toggleTagEnabled,
}: UseWorkspaceTagsRowsParams) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {policy, tags: policyTags} = policyData;

    let rows: WorkspaceTagTableRowData[];
    if (isMultiLevelTags) {
        rows = policyTagLists.reduce<WorkspaceTagTableRowData[]>((acc, policyTagList) => {
            const isDisabled = policyTagList.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            if (!isOffline && isDisabled) {
                return acc;
            }
            const areTagsEnabled = !!Object.values(policyTagList?.tags ?? {}).some((tag) => tag.enabled);
            const isSwitchDisabled = !policyTagList.required && !areTagsEnabled;
            const isSwitchEnabled = policyTagList.required && areTagsEnabled;
            const tagCount = Object.keys(policyTagList?.tags ?? {}).length;
            acc.push({
                keyForList: getTagListRowKey(policyTagList),
                value: policyTagList.name,
                name: getCleanedTagName(policyTagList.name),
                orderWeight: policyTagList.orderWeight,
                enabled: true,
                required: isSwitchEnabled,
                tagCount,
                disabled: isDisabled,
                isSelectionDisabled: isSwitchDisabled,
                isSwitchDisabled,
                pendingAction: getPendingAction(policyTagList),
                isLocked: !canWriteTags || isMakingLastRequiredTagListOptional(policy, policyTags, [policyTagList]),
                showEnabledSwitch: false,
                // Inline renaming targets single-level tags only; tag lists are renamed from their settings page.
                action: () => navigateToTagSettings(policyTagList.name, policyTagList.orderWeight),
                onClose: () => {},
            });
            return acc;
        }, []);
    } else {
        const firstTagList = policyTagLists.at(0);
        const enabledTagsCount = getCountOfEnabledTagsOfList(firstTagList?.tags);
        const isLastEnabledTagLocked = !!firstTagList?.required && enabledTagsCount === 1;
        const shouldShowPendingSwitch = Object.keys(firstTagList?.tags ?? {}).length > PENDING_SWITCH_TAG_COUNT_THRESHOLD;
        rows = Object.values(firstTagList?.tags ?? {}).reduce<WorkspaceTagTableRowData[]>((acc, tag) => {
            const isDisabled = tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            if (!isOffline && isDisabled) {
                return acc;
            }
            const approverEmail = approverEmailByTagName?.[tag.name];
            const approverPersonalDetail = employeePersonalDetails[approverEmail ?? ''];
            const {avatar: approverAvatar, displayName = approverEmail, accountID: approverAccountID} = approverPersonalDetail ?? {};
            const approverDisplayName = displayName ? formatPhoneNumber(displayName) : '';
            const isLastEnabledTagAndEnabled = isLastEnabledTagLocked && tag.enabled;
            acc.push({
                keyForList: tag.name,
                value: tag.name,
                name: getCleanedTagName(tag.name),
                enabled: tag.enabled,
                glCode: tag['GL Code'],
                approverAvatar,
                approverAccountID,
                approverDisplayName,
                disabled: isDisabled,
                errors: tag.errors ?? undefined,
                pendingAction: tag.pendingAction,
                pending: shouldShowPendingSwitch && tag.pendingFields?.enabled === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                isLocked: !canWriteTags || isLastEnabledTagAndEnabled,
                showEnabledSwitch: true,
                // Whether editing is paused by selection mode is decided by each row, so entering or leaving it doesn't rebuild every row.
                canEditName: canWriteTags,
                action: () => navigateToTagSettings(tag.name),
                onToggleEnabled: (enabled: boolean) => toggleTagEnabled(enabled, tag),
                onRenameName: (newName: string) =>
                    showInlineEditError(renameTagInline(translate, policyData, tag.name, newName, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion())),
                onClose: () =>
                    clearPolicyTagErrors({
                        policyID,
                        tagName: tag.name,
                        tagListIndex: 0,
                        policyTags,
                    }),
            });
            return acc;
        }, []);
    }

    return rows;
}

export default useWorkspaceTagsRows;
