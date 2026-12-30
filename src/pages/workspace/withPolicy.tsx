import useOnyx from '@hooks/useOnyx';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';

import type {AuthScreensParamList, ReimbursementAccountNavigatorParamList, SettingsNavigatorParamList, WorkspaceSplitNavigatorParamList} from '@navigation/types';

import {updateLastAccessedWorkspace} from '@userActions/Policy/Policy';

import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentType} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect} from 'react';

type NavigatorsParamList = AuthScreensParamList & SettingsNavigatorParamList & ReimbursementAccountNavigatorParamList & WorkspaceSplitNavigatorParamList;

type PolicyRouteName =
    | typeof SCREENS.REIMBURSEMENT_ACCOUNT_ROOT
    | typeof SCREENS.WORKSPACE.INITIAL
    | typeof SCREENS.WORKSPACE.PROFILE
    | typeof SCREENS.WORKSPACE.MORE_FEATURES
    | typeof SCREENS.WORKSPACE.MEMBERS
    | typeof SCREENS.WORKSPACE.MEMBERS_ROLE
    | typeof SCREENS.WORKSPACE.AGENTS
    | typeof SCREENS.WORKSPACE.EXPENSIFY_CARD
    | typeof SCREENS.WORKSPACE.COMPANY_CARDS
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_ROLE
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_CATEGORY_VISIBILITY
    | typeof SCREENS.WORKSPACE.INVITE_MESSAGE_APPROVER
    | typeof SCREENS.WORKSPACE.WORKFLOWS_PAYER
    | typeof SCREENS.WORKSPACE.WORKFLOWS
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKFLOWS_APPROVALS_EXPENSES_FROM
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT
    | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_FORK
    | typeof SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_MONTHLY_OFFSET
    | typeof SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_WEEKLY_OFFSET
    | typeof SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_SEMI_MONTHLY_OFFSET
    | typeof SCREENS.WORKSPACE.TIMEZONE
    | typeof SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_FREQUENCY
    | typeof SCREENS.WORKSPACE.WORKFLOWS_CURRENCY_CONVERSION_FEES
    | typeof SCREENS.WORKSPACE.WORKFLOWS_REIMBURSEMENT_COUNTRIES
    | typeof SCREENS.WORKSPACE.MEMBER_DETAILS
    | typeof SCREENS.WORKSPACE.MEMBER_DETAILS_ROLE
    | typeof SCREENS.WORKSPACE.MEMBER_DETAILS_CATEGORY_VISIBILITY
    | typeof SCREENS.WORKSPACE.MEMBER_DETAILS_TAG_VISIBILITY
    | typeof SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT
    | typeof SCREENS.WORKSPACE.MEMBER_OFFICE_LOCATION
    | typeof SCREENS.WORKSPACE.MEMBER_TRAVEL_ACCESS
    | typeof SCREENS.WORKSPACE.MEMBERS_CHANGE_OFFICE_LOCATION
    | typeof SCREENS.WORKSPACE.MEMBERS_BULK_CATEGORY_VISIBILITY
    | typeof SCREENS.WORKSPACE.MEMBERS_CHANGE_WORK_ARRANGEMENT
    | typeof SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT
    | typeof SCREENS.WORKSPACE.MEMBER_CUSTOM_FIELD
    | typeof SCREENS.WORKSPACE.INVOICES
    | typeof SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_CHECK
    | typeof SCREENS.WORKSPACE.TAX_EDIT
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_OVERVIEW_ADDRESS
    | typeof SCREENS.WORKSPACE.DISTANCE_RATE_TAX_RATE_EDIT
    | typeof SCREENS.WORKSPACE.DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_CREATE
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_SETTINGS
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_ADD_VALUE
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_VALUE
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_INITIAL_VALUE
    | typeof SCREENS.WORKSPACE.REPORT_FIELDS_VALUE_SETTINGS
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_SETTINGS
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_ADD_VALUE
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_VALUE
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_INITIAL_VALUE
    | typeof SCREENS.WORKSPACE.INVOICE_FIELDS_VALUE_SETTINGS
    | typeof SCREENS.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION
    | typeof SCREENS.WORKSPACE.RULES
    | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW
    | typeof SCREENS.WORKSPACE.COMPANY_CARDS_BROKEN_CARD_FEED_CONNECTION
    | typeof SCREENS.WORKSPACE.COMPANY_CARDS_REFRESH_CARD_FEED_CONNECTION
    | typeof SCREENS.WORKSPACE.COMPANY_CARD_ADD_WORK_EMAIL
    | typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL
    | typeof SCREENS.WORKSPACE.ACCOUNTING.CLAIM_OFFER
    | typeof SCREENS.WORKSPACE.ACCOUNTING.CONNECT
    | typeof SCREENS.WORKSPACE.TIME_TRACKING
    | typeof SCREENS.WORKSPACE.VENDORS
    | typeof SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_PROGRAM_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_ACCOUNT_CARD_LIST
    | typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR
    | typeof SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_CUSTOM_FORM_ID
    | typeof SCREENS.WORKSPACE.ACCOUNTING.XERO_MAP_TRACKING_CATEGORY;

type PolicyRoute = PlatformStackRouteProp<NavigatorsParamList, PolicyRouteName>;

function getPolicyIDFromRoute(route: PolicyRoute): string | undefined {
    return route?.params?.policyID;
}

type WithPolicyOnyxProps = {
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyDraft: OnyxEntry<OnyxTypes.Policy>;
    isLoadingPolicy: boolean;
};

type WithPolicyProps = WithPolicyOnyxProps & {
    route: PolicyRoute;
};

const policyDefaultProps: WithPolicyOnyxProps = {
    // The 57 files that use withPolicyAndFullscreenLoading get an empty object, not undefined, while the policy is missing.
    // Typing that empty object truthfully would change the policy prop of every one of those pages.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    policy: {} as OnyxTypes.Policy,
    // The 57 files that use withPolicyAndFullscreenLoading get an empty draft object, not undefined, while the draft is missing.
    // Typing that empty object truthfully would change the policyDraft prop of every one of those pages.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    policyDraft: {} as OnyxTypes.Policy,
    isLoadingPolicy: false,
};

type WithPolicyImplProps<TProps extends WithPolicyProps> = {
    WrappedComponent: ComponentType<TProps>;
} & Omit<TProps, keyof WithPolicyOnyxProps>;

function WithPolicyImpl<TProps extends WithPolicyProps>({WrappedComponent, ...props}: WithPolicyImplProps<TProps>) {
    const policyID = getPolicyIDFromRoute(props.route as PolicyRoute);
    const [hasLoadedApp] = useOnyx(ONYXKEYS.HAS_LOADED_APP);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

    const isLoadingPolicy = !hasLoadedApp;

    useEffect(() => {
        if (!policyID) {
            return;
        }
        updateLastAccessedWorkspace(policyID);
    }, [policyID]);

    return (
        <WrappedComponent
            // TypeScript cannot prove that Omit<TProps, keyof WithPolicyOnyxProps> plus the three props set below is TProps when TProps is generic
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            {...(props as unknown as TProps)}
            policy={policy}
            policyDraft={policyDraft}
            isLoadingPolicy={isLoadingPolicy}
        />
    );
}

/*
 * HOC for connecting a policy in Onyx corresponding to the policyID in route params
 */
export default function <TProps extends WithPolicyProps>(WrappedComponent: ComponentType<TProps>): React.ComponentType<Omit<TProps, keyof WithPolicyOnyxProps>> {
    function WithPolicy(props: Omit<TProps, keyof WithPolicyOnyxProps>) {
        return (
            <WithPolicyImpl
                WrappedComponent={WrappedComponent}
                {...props}
            />
        );
    }

    return WithPolicy;
}

export {policyDefaultProps};
export type {WithPolicyOnyxProps, WithPolicyProps};
