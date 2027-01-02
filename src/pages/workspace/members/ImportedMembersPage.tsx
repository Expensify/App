import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {ColumnRole} from '@components/ImportColumn';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';

import useCloseImportPage from '@hooks/useCloseImportPage';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {importPolicyMembers, setImportedSpreadsheetMemberData} from '@libs/actions/Policy/Member';
import Tab from '@libs/actions/Tab';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {
    findColumnName,
    findDuplicateColumnLabel,
    generateColumnNames,
    getApproverColumnRole,
    getImportedApprovers,
    normalizeImportedAmount,
    parseApproverColumnRole,
} from '@libs/importSpreadsheetUtils';
import {validateAmount} from '@libs/MoneyRequestUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {
    canMemberAssignElevatedRole,
    canMemberAssignRole,
    canMemberManageMemberWithRole,
    getApprovalWorkflow,
    isControlPolicy as isControlPolicyUtil,
    isPolicyMemberWithoutPendingDelete,
} from '@libs/PolicyUtils';
import {isControlPolicyOnlyRole} from '@libs/PolicyUtils/permissions';
import {filterRulesForPolicy} from '@libs/RuleUtils';
import {hasApprovalWorkflowRules, isApprovalWorkflowLockedByIntegration} from '@libs/WorkflowUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {ImportedSpreadsheet, ImportedSpreadsheetMemberData} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import once from 'lodash/once';
import React, {useState} from 'react';
import {View} from 'react-native';

type ImportedMembersPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBERS_IMPORTED | typeof SCREENS.WORKSPACE.WORKFLOWS_IMPORTED>;

type ImportValidation = {
    errors: Record<string, string | null>;
    validatedAmounts?: ReadonlyMap<string, string>;
    parsedApprovers?: ReturnType<typeof getImportedApprovers>;
};

function useMemberRowValidation(spreadsheet: OnyxEntry<ImportedSpreadsheet>, currency: string | undefined, currencySymbol: string | undefined, canImportApprovers: boolean) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();

    // The first click and the render that enables inline errors share the same row checks.
    return once((): ImportValidation => {
        const columns = Object.values(spreadsheet?.columns ?? {});
        const {containsHeader = true} = spreadsheet ?? {};
        const decimals = getCurrencyDecimals(currency);
        const validatedAmounts = new Map<string, string>();
        const invalidAmountColumn = columns.find(
            (column, columnIndex) =>
                (column === CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD || parseApproverColumnRole(column)?.field === 'limit') &&
                spreadsheet?.data?.at(columnIndex)?.some((value, index) => {
                    if (containsHeader && index === 0) {
                        return false;
                    }
                    const amount = String(value).trim();
                    if (!amount || validatedAmounts.has(amount)) {
                        return false;
                    }
                    const normalizedValue = normalizeImportedAmount(amount, currencySymbol, currency);
                    if (!validateAmount(normalizedValue, decimals)) {
                        return true;
                    }
                    validatedAmounts.set(amount, normalizedValue);
                    return false;
                }),
        );
        if (invalidAmountColumn) {
            return {
                errors: {
                    approvalLimit: translate(invalidAmountColumn === CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD ? 'spreadsheet.invalidApprovalLimit' : 'spreadsheet.invalidOverAmount'),
                },
            };
        }

        if (!canImportApprovers) {
            return {errors: {}, validatedAmounts};
        }

        const parsedApprovers = getImportedApprovers({
            spreadsheetData: spreadsheet?.data ?? [],
            mappedColumns: columns,
            containsHeader,
            currencySymbol,
            currency,
            validatedAmounts,
        });
        const {error} = parsedApprovers;
        return {
            errors: error ? {approvers: translate(error.translationKey, error.rowNumber)} : {},
            parsedApprovers,
        };
    });
}

function ImportedMembersPage({route}: ImportedMembersPageProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {showConfirmModal} = useConfirmModal();
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [isImporting, setIsImporting] = useState(false);
    const [isValidationEnabled, setIsValidationEnabled] = useState(false);
    const {setIsClosing} = useCloseImportPage();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: (rulesCollection) => filterRulesForPolicy(rulesCollection, policyID)});
    const {getCurrencySymbol} = useCurrencyListActions();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const canAssignElevatedRoles = canMemberAssignElevatedRole(policy, currentUserLogin);
    const currency = policy?.outputCurrency;
    const currencySymbol = getCurrencySymbol(currency ?? '');

    // The same mapping screen is reused for the Members importer and the Workflows importer. When it is reached from the
    // Workflows page we keep the user in the Workflows context (title + back + return + confirmation navigation).
    const isWorkflowsImport = route.name === SCREENS.WORKSPACE.WORKFLOWS_IMPORTED;

    const columnNames = generateColumnNames(spreadsheet?.data?.length ?? 0);
    const {containsHeader = true} = spreadsheet ?? {};
    const isControlPolicy = isControlPolicyUtil(policy);

    // With rules, each row lists every approver of the member's workflow, each with their own approval type and limit,
    // instead of the member's own submitsTo, forwardsTo and limit
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();

    // An integration that sets the approvers overwrites them on its next sync, so while it locks the workflows the importer
    // leaves the approver columns out and only imports the rest of each member
    const canImportApproverColumns = !isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules(rules, policyID));

    // Approval workflows don't route any report while approvals are off, so their approvers are only imported while approvals are on
    const canImportApprovers = shouldUseApprovalWorkflowRules && canImportApproverColumns && getApprovalWorkflow(policy) !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;

    const columns = Object.values(spreadsheet?.columns ?? {});
    const columnRoles: ColumnRole[] = [
        {text: translate('common.ignore'), value: CONST.CSV_IMPORT_COLUMNS.IGNORE},
        {text: translate('common.email'), value: CONST.CSV_IMPORT_COLUMNS.EMAIL, isRequired: true},
    ];
    if (canAssignElevatedRoles) {
        columnRoles.push({text: translate('common.role'), value: CONST.CSV_IMPORT_COLUMNS.ROLE});
    }
    if (shouldUseApprovalWorkflowRules) {
        columnRoles.push(
            {text: translate('workspace.common.customField1'), value: CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_1},
            {text: translate('workspace.common.customField2'), value: CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2},
        );

        if (canImportApprovers) {
            // Offer the approvers that the headers or the mapping already use, plus the next one so its columns can be mapped too
            const usedApproverPositions = [...(spreadsheet?.data ?? []).map((column) => findColumnName(column.at(0) ?? '')), ...columns].map(
                (columnRole) => parseApproverColumnRole(columnRole)?.position ?? 0,
            );
            const approverCount = Math.min(Math.max(0, ...usedApproverPositions) + 1, CONST.IMPORT_SPREADSHEET.MAX_APPROVERS);
            for (let position = 1; position <= approverCount; position++) {
                columnRoles.push(
                    {text: translate('spreadsheet.approverColumn', position), value: getApproverColumnRole(position, 'approver')},
                    {text: translate('spreadsheet.approverApprovalTypeColumn', position), value: getApproverColumnRole(position, 'approvalType')},
                    {text: translate('spreadsheet.approverLimitColumn', position), value: getApproverColumnRole(position, 'limit')},
                );
            }
        }
    } else {
        if (canImportApproverColumns) {
            columnRoles.push(
                {text: translate('common.submitTo'), value: CONST.CSV_IMPORT_COLUMNS.SUBMIT_TO},
                {text: translate('common.forwardTo'), value: CONST.CSV_IMPORT_COLUMNS.APPROVE_TO},
            );
        }
        columnRoles.push(
            {text: translate('workspace.common.customField1'), value: CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_1},
            {text: translate('workspace.common.customField2'), value: CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2},
        );
        if (canImportApproverColumns) {
            columnRoles.push(
                {text: translate('common.approvalLimit'), value: CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD},
                {text: translate('common.overLimitForwardTo'), value: CONST.CSV_IMPORT_COLUMNS.APPROVE_TO_ALTERNATE},
            );
        }
    }

    const validateRows = useMemberRowValidation(spreadsheet, currency, currencySymbol, canImportApprovers);
    const validate = (): ImportValidation => {
        const missingRequiredColumns = columnRoles.find((role) => role.isRequired && !columns.includes(role.value));
        if (missingRequiredColumns) {
            return {errors: {required: translate('spreadsheet.fieldNotMapped', missingRequiredColumns.text)}};
        }

        const duplicate = findDuplicateColumnLabel(columns, columnRoles);
        if (duplicate) {
            return {errors: {duplicates: translate('spreadsheet.singleFieldMultipleColumns', duplicate)}};
        }

        return validateRows();
    };

    const closeImportPageAndModal = () => {
        setIsClosing(true);
        setIsImporting(false);
    };

    // Only runs once the import succeeded (it is the confirm modal's onModalHide). Workflows returns to a tabbed page that
    // reopens on the tab the user left, so point it at Approvals — otherwise the imported workflows are hidden behind it.
    const navigateBackToMembers = () => {
        const returnRoute = isWorkflowsImport ? ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID) : ROUTES.WORKSPACE_MEMBERS.getRoute(policyID);
        if (isWorkflowsImport) {
            Tab.setSelectedTab(CONST.TAB.WORKFLOWS_TAB_TYPE, CONST.TAB.WORKFLOWS.APPROVALS);
        }
        Navigation.goBack(returnRoute, {waitForTransition: true});
    };

    const importMembers = async () => {
        setIsValidationEnabled(true);

        const {errors, parsedApprovers, validatedAmounts} = validate();
        if (Object.keys(errors).length > 0) {
            return;
        }

        // A mismatched approval type and limit can happen on any number of approvers, so they're listed together in a modal
        // that scrolls once the list gets long, instead of as an error for the first row with one
        const {approversByRow, limitMismatchApproverEmails} = parsedApprovers ?? {approversByRow: [], limitMismatchApproverEmails: []};
        if (limitMismatchApproverEmails.length > 0) {
            showConfirmModal({
                title: translate('spreadsheet.importFailedTitle'),
                subtitle: (
                    <View style={[styles.renderHTML, styles.flexRow, styles.mb4]}>
                        <RenderHTML html={translate('spreadsheet.approvalLimitMismatch')} />
                    </View>
                ),
                prompt: limitMismatchApproverEmails.map((email) => `${CONST.DOT_SEPARATOR} ${formatPhoneNumber(email)}`).join('\n'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                shouldEnablePromptScroll: true,
            });
            return;
        }

        let isRoleMissing = false;
        let shouldShowMemberRolePermissionWarning = false;

        const membersRolesColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.ROLE);

        const hasControlPolicyOnlyRole =
            membersRolesColumn !== -1 &&
            spreadsheet?.data?.at(membersRolesColumn)?.some((role, index) => {
                const memberRole = containsHeader ? spreadsheet?.data?.at(membersRolesColumn)?.at(index + 1) : (role ?? '');
                return isControlPolicyOnlyRole(memberRole);
            });
        const controlPolicyColumns = [
            CONST.CSV_IMPORT_COLUMNS.SUBMIT_TO,
            CONST.CSV_IMPORT_COLUMNS.APPROVE_TO,
            CONST.CSV_IMPORT_COLUMNS.APPROVE_TO_ALTERNATE,
            CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD,
            CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_1,
            CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2,
        ];
        const hasControlPolicyColumns = controlPolicyColumns.some((column) => columns.includes(column)) || columns.some((column) => !!parseApproverColumnRole(column));
        const isRequiredControlPolicy = hasControlPolicyColumns || hasControlPolicyOnlyRole;

        if (isRequiredControlPolicy && !isControlPolicy) {
            Navigation.navigate(
                ROUTES.WORKSPACE_UPGRADE.getRoute(
                    route.params.policyID,
                    hasControlPolicyOnlyRole ? CONST.UPGRADE_FEATURE_INTRO_MAPPING.controlPolicyRoles.alias : CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias,
                    Navigation.getActiveRoute(),
                    undefined,
                    // Both the Control-only roles and the Control-only columns require the Control plan, so a Submit workspace must upgrade to Control here rather than the Collect default
                    CONST.POLICY.TYPE.CORPORATE,
                ),
            );
            return;
        }

        const membersEmailsColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.EMAIL);

        // Approvers are matched against members by email, so both are read the way the backend stores logins
        const membersEmails = spreadsheet?.data[membersEmailsColumn].map((email) => (shouldUseApprovalWorkflowRules ? email.trim().toLowerCase() : email));
        const membersRoles = membersRolesColumn !== -1 ? spreadsheet?.data[membersRolesColumn].map((role) => role) : [];
        const membersSubmitsToColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.SUBMIT_TO);
        const membersForwardsToColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.APPROVE_TO);
        const membersCustomField1Column = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_1);
        const membersCustomField2Column = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2);
        const membersApprovalLimitColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD);
        const membersOverLimitForwardsToColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.APPROVE_TO_ALTERNATE);
        const membersSubmitsTo = membersSubmitsToColumn !== -1 ? spreadsheet?.data[membersSubmitsToColumn].map((submitsTo) => submitsTo) : [];
        const membersForwardsTo = membersForwardsToColumn !== -1 ? spreadsheet?.data[membersForwardsToColumn].map((forwardsTo) => forwardsTo) : [];
        const membersCustomField1 = membersCustomField1Column !== -1 ? spreadsheet?.data[membersCustomField1Column].map((v) => v) : [];
        const membersCustomField2 = membersCustomField2Column !== -1 ? spreadsheet?.data[membersCustomField2Column].map((v) => v) : [];
        const membersApprovalLimit = membersApprovalLimitColumn !== -1 ? spreadsheet?.data[membersApprovalLimitColumn] : [];
        const membersOverLimitForwardsTo = membersOverLimitForwardsToColumn !== -1 ? spreadsheet?.data[membersOverLimitForwardsToColumn].map((v) => v) : [];
        const members = membersEmails?.slice(containsHeader ? 1 : 0).map((email, index): ImportedSpreadsheetMemberData => {
            const isPolicyMember = isPolicyMemberWithoutPendingDelete(email, policy);
            let role = isPolicyMember ? (policy?.employeeList?.[email]?.role ?? '') : '';
            const importedRole = membersRoles?.[containsHeader ? index + 1 : index];
            const canManageCurrentRole = !isPolicyMember || canMemberManageMemberWithRole(policy, currentUserLogin, role);
            const isImportedRoleValid = Object.values(CONST.POLICY.ROLE).some((policyRole) => policyRole === importedRole);
            if (canAssignElevatedRoles && membersRolesColumn !== -1 && importedRole && canManageCurrentRole) {
                if (canMemberAssignRole(policy, currentUserLogin, importedRole)) {
                    role = importedRole;
                } else if (!isPolicyMember && isImportedRoleValid) {
                    role = CONST.POLICY.ROLE.USER;
                    shouldShowMemberRolePermissionWarning = true;
                }
            }
            if (canAssignElevatedRoles && membersRolesColumn !== -1 && !role) {
                isRoleMissing = true;
            }
            if (!canAssignElevatedRoles && !role) {
                role = CONST.POLICY.ROLE.USER;
            }
            const customField1 = membersCustomField1Column !== -1 ? (membersCustomField1?.[containsHeader ? index + 1 : index] ?? '') : undefined;
            const customField2 = membersCustomField2Column !== -1 ? (membersCustomField2?.[containsHeader ? index + 1 : index] ?? '') : undefined;
            if (shouldUseApprovalWorkflowRules) {
                const approvers = approversByRow.at(index) ?? [];
                return {email, role, customField1, customField2, approvers: approvers.length > 0 ? approvers : undefined};
            }

            let submitsTo = '';
            if (membersSubmitsToColumn !== -1 && membersSubmitsTo?.[containsHeader ? index + 1 : index]) {
                submitsTo = membersSubmitsTo?.[containsHeader ? index + 1 : index];
            }
            let forwardsTo = '';
            if (membersForwardsToColumn !== -1 && membersForwardsTo?.[containsHeader ? index + 1 : index]) {
                forwardsTo = membersForwardsTo?.[containsHeader ? index + 1 : index];
            }
            let approvalLimit: string | undefined;
            if (membersApprovalLimitColumn !== -1) {
                const approvalLimitValue = String(membersApprovalLimit?.[containsHeader ? index + 1 : index] ?? '').trim();
                const normalizedApprovalLimit = validatedAmounts?.get(approvalLimitValue) ?? '';
                approvalLimit = normalizedApprovalLimit;
                if (normalizedApprovalLimit !== '') {
                    approvalLimit = String(convertToBackendAmount(Number.parseFloat(normalizedApprovalLimit)));
                }
            }
            const overLimitForwardsTo = membersOverLimitForwardsToColumn !== -1 ? (membersOverLimitForwardsTo?.[containsHeader ? index + 1 : index] ?? '') : undefined;

            return {
                email,
                role,
                submitsTo,
                forwardsTo,
                customField1,
                customField2,
                approvalLimit,
                overLimitForwardsTo,
            };
        });

        const allMembers = [...(members ?? [])];
        // A spreadsheet can list thousands of members, so we keep their emails in a Set, updated with every push to allMembers.
        const allMemberEmails = new Set(allMembers.map((member) => member.email));

        // Add approvers who are not in the workspace
        const approverEmails = (members ?? []).flatMap((member) => (member.approvers ?? []).map((approver) => approver.email));
        for (const approverEmail of approverEmails) {
            if (allMemberEmails.has(approverEmail) || isPolicyMemberWithoutPendingDelete(approverEmail, policy)) {
                continue;
            }
            isRoleMissing = true;
            allMembers.push({email: approverEmail, role: ''});
            allMemberEmails.add(approverEmail);
        }

        // Add submitsTo, forwardsTo, and overLimitForwardsTo members if they are not in the workspace
        if (members) {
            for (const member of members) {
                if (member.submitsTo && !allMemberEmails.has(member.submitsTo) && !isPolicyMemberWithoutPendingDelete(member.submitsTo, policy)) {
                    isRoleMissing = true;
                    allMembers.push({
                        email: member.submitsTo,
                        role: '',
                        submitsTo: '',
                        forwardsTo: '',
                        customField1: undefined,
                        customField2: undefined,
                        approvalLimit: undefined,
                        overLimitForwardsTo: undefined,
                    });
                    allMemberEmails.add(member.submitsTo);
                }

                if (member.forwardsTo && !allMemberEmails.has(member.forwardsTo) && !isPolicyMemberWithoutPendingDelete(member.forwardsTo, policy)) {
                    isRoleMissing = true;
                    allMembers.push({
                        email: member.forwardsTo,
                        role: policy?.employeeList?.[member.forwardsTo]?.role ?? '',
                        submitsTo: '',
                        forwardsTo: '',
                        customField1: undefined,
                        customField2: undefined,
                        approvalLimit: undefined,
                        overLimitForwardsTo: undefined,
                    });
                    allMemberEmails.add(member.forwardsTo);
                }

                if (member.overLimitForwardsTo && !allMemberEmails.has(member.overLimitForwardsTo) && !isPolicyMemberWithoutPendingDelete(member.overLimitForwardsTo, policy)) {
                    isRoleMissing = true;
                    allMembers.push({
                        email: member.overLimitForwardsTo,
                        role: policy?.employeeList?.[member.overLimitForwardsTo]?.role ?? '',
                        submitsTo: '',
                        forwardsTo: '',
                        customField1: undefined,
                        customField2: undefined,
                        approvalLimit: undefined,
                        overLimitForwardsTo: undefined,
                    });
                    allMemberEmails.add(member.overLimitForwardsTo);
                }
            }
        }

        if (isRoleMissing) {
            await setImportedSpreadsheetMemberData(allMembers, shouldShowMemberRolePermissionWarning);
            Navigation.navigate(isWorkflowsImport ? ROUTES.WORKSPACE_WORKFLOWS_IMPORTED_CONFIRMATION.getRoute(policyID) : ROUTES.WORKSPACE_MEMBERS_IMPORTED_CONFIRMATION.getRoute(policyID));
        } else {
            setIsImporting(true);
            const importFinalModal = await importPolicyMembers(policy, allMembers, shouldShowMemberRolePermissionWarning, rules, currentUserLogin);
            const didShowImportFinalModal = await showImportSpreadsheetConfirmModal(importFinalModal, {onModalHide: navigateBackToMembers});
            if (!didShowImportFinalModal) {
                setIsImporting(false);
                return;
            }
            closeImportPageAndModal();
        }
    };

    const spreadsheetColumns = spreadsheet?.data;
    if (!spreadsheetColumns) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            testID="ImportedMembersPage"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderWithBackButtonAndTitle
                title={isWorkflowsImport ? translate('spreadsheet.importWorkflows') : translate('workspace.people.importMembers')}
                onBackButtonPress={() => Navigation.goBack(isWorkflowsImport ? ROUTES.WORKSPACE_WORKFLOWS_IMPORT.getRoute(policyID) : ROUTES.WORKSPACE_MEMBERS_IMPORT.getRoute(policyID))}
            />
            <ImportSpreadsheetColumns
                spreadsheetColumns={spreadsheetColumns}
                columnNames={columnNames}
                importFunction={importMembers}
                errors={isValidationEnabled ? validate().errors : undefined}
                columnRoles={columnRoles}
                isButtonLoading={isImporting}
                learnMoreLink={CONST.IMPORT_SPREADSHEET.MEMBERS_ARTICLE_LINK}
            />
        </ScreenWrapper>
    );
}

export default ImportedMembersPage;
