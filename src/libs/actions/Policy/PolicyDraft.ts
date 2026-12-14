/**
 * Draft-workspace builders kept outside `Policy.ts` so callers that only need them do not import the policy action module, which
 * pulls in `ReportUtils`, `PolicyUtils` and the task action layer and closes an import cycle.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {generateHexadecimalValue} from '@libs/NumberUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {IntroSelected} from '@src/types/onyx';
import type {CreatableWorkspaceType, CustomUnit} from '@src/types/onyx/Policy';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {PUBLIC_DOMAINS_SET, Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

type PolicyOwner = {
    email: string | undefined;
    accountID: number | undefined;
};

type OptimisticCustomUnits = {
    customUnits: Record<string, CustomUnit>;
    customUnitID: string;
    customUnitRateID: string;
    outputCurrency: string;
};

const LAST_C0_CONTROL_CODE_POINT = 0x1f;
const DELETE_CODE_POINT = 0x7f;
const LAST_C1_CONTROL_CODE_POINT = 0x9f;
const FIRST_SURROGATE_CODE_POINT = 0xd800;
const LAST_SURROGATE_CODE_POINT = 0xdfff;

/**
 * Checks a generated name part the same way Auth checks policy names, which rejects C0 controls, DEL, C1 controls and malformed UTF-8.
 * Iterating a string yields whole code points, so a value in the surrogate range is a surrogate without its pair, which has no UTF-8 form.
 */
function isValidWorkspaceNamePart(namePart: string): boolean {
    for (const character of namePart) {
        const codePoint = character.codePointAt(0) ?? 0;
        const isC0Control = codePoint <= LAST_C0_CONTROL_CODE_POINT;
        const isDeleteOrC1Control = codePoint >= DELETE_CODE_POINT && codePoint <= LAST_C1_CONTROL_CODE_POINT;
        const isUnpairedSurrogate = codePoint >= FIRST_SURROGATE_CODE_POINT && codePoint <= LAST_SURROGATE_CODE_POINT;
        if (isC0Control || isDeleteOrC1Control || isUnpairedSurrogate) {
            return false;
        }
    }
    return true;
}

/**
 * Gets the name that a generated workspace name is built from. A valid display name is trimmed and its first letter is capitalized.
 *
 * @returns undefined when the generated name should be the localized group workspace name instead. That is the case for SMS logins, and
 * for a legacy display name or an email part that Auth rejects in a policy name, because Auth then rejects the whole create request.
 */
function getDisplayNameForWorkspace(email: string, userDisplayName: string | undefined): string | undefined {
    const emailParts = email.split('@');
    const domain = emailParts.at(1) ?? '';
    const isSMSDomain = `@${domain}` === CONST.SMS.DOMAIN;
    if (isSMSDomain) {
        return undefined;
    }

    let displayNameForWorkspace: string;
    const displayName = userDisplayName?.trim();
    if (!PUBLIC_DOMAINS_SET.has(domain.toLowerCase())) {
        displayNameForWorkspace = Str.UCFirst(domain.split('.').at(0) ?? '');
    } else if (userDisplayName && !isValidWorkspaceNamePart(userDisplayName)) {
        // Auth checks a name before trimming it, so the saved name is checked as is. Otherwise trimming would turn a name Auth rejects into a cleaned copy.
        return undefined;
    } else if (displayName) {
        displayNameForWorkspace = Str.UCFirst(displayName);
    } else {
        displayNameForWorkspace = Str.UCFirst(emailParts.at(0) ?? '');
    }

    return isValidWorkspaceNamePart(displayNameForWorkspace) ? displayNameForWorkspace : undefined;
}

/**
 * Generate a policy name based on an email and the last workspace number.
 */
function generateDefaultWorkspaceName(email: string, displayName: string | undefined, lastWorkspaceNumber: number | undefined, localeTranslate: LocalizedTranslate): string {
    const emailParts = email.split('@');
    if (emailParts?.length !== 2) {
        return '';
    }

    const workspaceNumber = lastWorkspaceNumber !== undefined ? lastWorkspaceNumber + 1 : undefined;
    const displayNameForWorkspace = getDisplayNameForWorkspace(email, displayName);
    if (displayNameForWorkspace === undefined) {
        return localeTranslate('workspace.new.myGroupWorkspace', {workspaceNumber});
    }

    return localeTranslate('workspace.new.workspaceName', displayNameForWorkspace, workspaceNumber);
}

/**
 * Returns a client generated 16 character hexadecimal value for the policyID
 */
function generatePolicyID(): string {
    return generateHexadecimalValue(16);
}

/**
 * Returns a client generated 13 character hexadecimal value for a custom unit ID
 */
function generateCustomUnitID(): string {
    return generateHexadecimalValue(13);
}

function buildOptimisticDistanceRateCustomUnits(currencyParam: string | undefined): OptimisticCustomUnits {
    const currency = currencyParam || CONST.CURRENCY.USD;
    const customUnitID = generateCustomUnitID();
    const customUnitRateID = generateCustomUnitID();

    const customUnits: Record<string, CustomUnit> = {
        [customUnitID]: {
            customUnitID,
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            attributes: {
                unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
            rates: {
                [customUnitRateID]: {
                    customUnitRateID,
                    name: CONST.CUSTOM_UNITS.DEFAULT_RATE,
                    rate: CONST.CUSTOM_UNITS.MILEAGE_IRS_RATE * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET,
                    enabled: true,
                    currency,
                },
            },
        },
    };

    return {
        customUnits,
        customUnitID,
        customUnitRateID,
        outputCurrency: currency,
    };
}

type CreateDraftInitialWorkspaceParams = {
    introSelected: OnyxEntry<IntroSelected>;
    workspaceName: string;
    currentUserAccountID: number;
    currentUserEmail: string;
    currency: string | undefined;
    policyID?: string;
    makeMeAdmin?: boolean;
    file?: File;
    type?: CreatableWorkspaceType;
    isAnnualSubscription?: boolean;
};

/**
 * Optimistically creates a Policy Draft for a new workspace
 */
function createDraftInitialWorkspace({
    introSelected,
    workspaceName,
    currentUserAccountID,
    currentUserEmail,
    currency,
    policyID = generatePolicyID(),
    makeMeAdmin = false,
    file,
    type = CONST.POLICY.TYPE.TEAM,
    isAnnualSubscription = false,
}: CreateDraftInitialWorkspaceParams) {
    const {customUnits, outputCurrency} = buildOptimisticDistanceRateCustomUnits(currency);
    const shouldEnableWorkflowsByDefault =
        !introSelected?.choice || introSelected.choice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM || introSelected.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`,
            value: {
                id: policyID,
                type: type || (isAnnualSubscription ? CONST.POLICY.TYPE.CORPORATE : CONST.POLICY.TYPE.TEAM),
                name: workspaceName,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: currentUserEmail,
                ownerAccountID: currentUserAccountID,
                areCategoriesEnabled: true,
                approver: currentUserEmail,
                areCompanyCardsEnabled: true,
                areExpensifyCardsEnabled: false,
                outputCurrency,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                customUnits,
                makeMeAdmin,
                autoReporting: true,
                autoReportingFrequency: shouldEnableWorkflowsByDefault ? CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE : CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                avatarURL: file?.uri ?? null,
                harvesting: {
                    enabled: !shouldEnableWorkflowsByDefault,
                },
                originalFileName: file?.name,
                employeeList: {
                    [currentUserEmail]: {
                        submitsTo: currentUserEmail,
                        email: currentUserEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        errors: {},
                    },
                },
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                pendingFields: {
                    autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                areWorkflowsEnabled: shouldEnableWorkflowsByDefault,
                defaultBillable: false,
                defaultReimbursable: true,
                disabledFields: {defaultBillable: true, reimbursable: false},
                requiresCategory: true,
            },
        },
    ];

    Onyx.update(optimisticData);
}

export type {PolicyOwner};
export {buildOptimisticDistanceRateCustomUnits, createDraftInitialWorkspace, generateCustomUnitID, generateDefaultWorkspaceName, generatePolicyID, getDisplayNameForWorkspace};
