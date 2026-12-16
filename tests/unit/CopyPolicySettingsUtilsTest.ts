import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {
    areAllTargetsAccountingCompatible,
    areAllTargetsCompatibleForAccountingPart,
    arePoliciesAccountingCompatible,
    FEATURE_ROWS,
    getAccountingConnectionIdentity,
    getCollectTargetsToUpgrade,
    getConnectionCompanyID,
    getControlOnlySelectedParts,
    getReceiptPartnersCopySettingsDescription,
    getTimeTrackingCopySettingsDescription,
    hasAutomaticJoiningToCopy,
    hasCurrencyConflictWithAnyTarget,
    hasTravelEntity,
    isCopyPolicySettingsPartEnabledOnSource,
    isCurrencyBlockedByTargetBA,
    isTargetCompatibleForAccountingPart,
    needsCurrencyForWorkflows,
    shouldRequireTravelTerms,
    shouldShowCopyPolicySettingsUpgradeStep,
} from '@libs/CopyPolicySettingsUtils';
import type {CopyPolicySettingsSourceFeatureContext} from '@libs/CopyPolicySettingsUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';

const TAX_FIELD_ID = 'field_id_TAX';

function makePolicyWithConnection(connectionName: ConnectionName, connectionPayload: Record<string, unknown>): Policy {
    const base = createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE);
    return {
        ...base,
        connections: {
            [connectionName]: connectionPayload,
        },
    } as Policy;
}

function makePolicyWithCurrency(id: number, outputCurrency: string, hasBankAccount: boolean): Policy {
    const policy = createRandomPolicy(id, CONST.POLICY.TYPE.CORPORATE);
    policy.outputCurrency = outputCurrency;
    policy.achAccount = hasBankAccount ? {bankAccountID: 123, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''} : undefined;
    return policy;
}

describe('CopyPolicySettingsUtils', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    describe('Travel provisioning', () => {
        it.each([
            {travelSettings: {spotnanaEntityID: 'source-entity'}},
            {travelSettings: {spotnanaCompanyID: 'source-company'}},
            {travelSettings: {associatedTravelDomainAccountID: '123'}},
            {isTravelProvisioned: true},
        ] satisfies Array<Partial<Policy>>)('requires consent for provisioned source %# even before a full policy load', (provisioningMarkers) => {
            // Given a source with only one provisioning marker cached on the device.
            const policy = {...createRandomPolicy(0), ...provisioningMarkers};

            // When checking Travel availability and consent for copying or duplication.
            const hasEntity = hasTravelEntity(policy);
            const requiresTerms = shouldRequireTravelTerms(policy, ['travel']);

            // Then provisioned sources require consent only when Travel is selected.
            expect(hasEntity).toBe(true);
            expect(requiresTerms).toBe(true);
            expect(shouldRequireTravelTerms(policy, ['overview'])).toBe(false);
        });

        it.each([undefined, {...createRandomPolicy(0), isTravelProvisioned: false, travelSettings: {}}])('does not require consent for an unprovisioned source %#', (policy) => {
            // Given a source with no provisioning markers or no cached policy.
            // When checking consent with Travel selected.
            const requiresTerms = shouldRequireTravelTerms(policy, ['travel']);

            // Then an unprovisioned source does not need Travel consent.
            expect(requiresTerms).toBe(false);
            expect(hasTravelEntity(policy)).toBe(false);
        });
    });

    describe('getConnectionCompanyID', () => {
        it('returns realmId for QuickBooks Online', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'REALM-123'}});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe('REALM-123');
        });

        it('returns top-level accountID for NetSuite', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'NS-ACME'});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE)).toBe('NS-ACME');
        });

        it('returns the database URL and company for Odoo, so the same company ID in another database counts as a different company', () => {
            // Given two workspaces connected to company 1, each in its own Odoo database
            const acmePolicy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.ODOO, {config: {url: 'https://acme.odoo.com', subsidiaryID: '1'}});
            const globexPolicy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.ODOO, {config: {url: 'https://globex.odoo.com', subsidiaryID: '1'}});

            // When the company IDs are read for the copy and bulk export checks
            const acmeCompanyID = getConnectionCompanyID(acmePolicy, CONST.POLICY.CONNECTIONS.NAME.ODOO);
            const globexCompanyID = getConnectionCompanyID(globexPolicy, CONST.POLICY.CONNECTIONS.NAME.ODOO);

            // Then each one includes its database, because Odoo company IDs repeat across databases
            expect(acmeCompanyID).toBe('https://acme.odoo.com:1');
            expect(globexCompanyID).not.toBe(acmeCompanyID);
        });

        it('returns the database URL for Odoo before a company is selected', () => {
            // Given an Odoo connection whose company hasn't been selected yet
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.ODOO, {config: {url: 'https://acme.odoo.com'}});

            // When the company ID is read for the copy check
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.ODOO);

            // Then the database still identifies it, so Copy workspace settings doesn't treat the connected workspace as unconnected
            expect(companyID).toBe('https://acme.odoo.com');
        });

        it('returns undefined for QuickBooks Online when realmId is an empty string', () => {
            // Given a QBO connection left with an empty realmId, which a failed entity switch writes when no entity was selected before
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: ''}});

            // When the company ID is read for the copy and bulk export checks
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO);

            // Then it matches a missing company ID, so the bulk export does not count the two as different companies
            expect(companyID).toBeUndefined();
        });

        it('returns undefined for NetSuite when accountID is an empty string', () => {
            // Given a NetSuite connection with an empty accountID
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: ''});

            // When the company ID is read for the copy and bulk export checks
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

            // Then it is treated as no company, the same way the credentials-based integrations treat an empty companyID
            expect(companyID).toBeUndefined();
        });

        it('returns credentials.companyID for Sage Intacct', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, {config: {credentials: {companyID: 'INTACCT-1'}}});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT)).toBe('INTACCT-1');
        });

        it('returns credentials.companyID for Xero', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.XERO, {config: {credentials: {companyID: 'XERO-1'}}});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe('XERO-1');
        });

        it('returns credentials.companyID for QuickBooks Desktop', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBD, {config: {credentials: {companyID: 'QBD-1'}}});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.QBD)).toBe('QBD-1');
        });

        it('returns the synced company ID for Digits', () => {
            // Given a Digits connection whose credentials hold a per-sign-in key, while the sync stored the company it reached
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.DIGITS, {
                config: {credentials: {companyID: 'sign-in-key'}},
                data: {company: {id: 'DIGITS-1', name: 'Merlin Technologies Inc.', currency: 'USD'}},
            });

            // When the company ID is read for the copy and bulk export checks
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.DIGITS);

            // Then it is the synced company, so two sign-ins to one Digits company count as the same company
            expect(companyID).toBe('DIGITS-1');
        });

        it('returns undefined for Digits before the company has synced', () => {
            // Given a Digits connection that authorized but has not completed its first sync
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.DIGITS, {config: {isConfigured: false}});

            // When the company ID is read
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.DIGITS);

            // Then there is no company to match on yet
            expect(companyID).toBeUndefined();
        });

        it('returns the COUNT workspace ID for COUNT, so two COUNT workspaces count as different companies', () => {
            // Given two Expensify workspaces, each connected to its own COUNT workspace
            const acmePolicy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.COUNT, {
                config: {isConfigured: true},
                data: {workspace: {id: 'COUNT-1', name: 'Acme', currency: 'USD', country: 'US'}},
            });
            const globexPolicy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.COUNT, {
                config: {isConfigured: true},
                data: {workspace: {id: 'COUNT-2', name: 'Globex', currency: 'USD', country: 'US'}},
            });

            // When the company IDs are read for the copy and bulk export checks
            const acmeCompanyID = getConnectionCompanyID(acmePolicy, CONST.POLICY.CONNECTIONS.NAME.COUNT);
            const globexCompanyID = getConnectionCompanyID(globexPolicy, CONST.POLICY.CONNECTIONS.NAME.COUNT);

            // Then each one is its COUNT workspace, so settings aren't copied and reports aren't bulk exported across them
            expect(acmeCompanyID).toBe('COUNT-1');
            expect(globexCompanyID).toBe('COUNT-2');
        });

        it('returns undefined for COUNT before the workspace has synced', () => {
            // Given a COUNT connection that authorized but has not completed its first sync
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.COUNT, {config: {isConfigured: false}});

            // When the company ID is read
            const companyID = getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.COUNT);

            // Then there is no company to match on yet
            expect(companyID).toBeUndefined();
        });

        it('returns undefined when the connection field is missing', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {}});
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBeUndefined();
        });

        it('returns undefined when the policy has no connections at all', () => {
            const policy = createRandomPolicy(0);
            expect(getConnectionCompanyID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBeUndefined();
        });
    });

    describe('getAccountingConnectionIdentity', () => {
        it('returns null for a policy with no connections', () => {
            const policy = createRandomPolicy(0);
            expect(getAccountingConnectionIdentity(policy)).toBeNull();
        });

        it('returns null for undefined input', () => {
            expect(getAccountingConnectionIdentity(undefined)).toBeNull();
        });

        it('returns the first valid accounting connection identity', () => {
            const policy = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'NS-ACME'});
            expect(getAccountingConnectionIdentity(policy)).toEqual({
                connectionName: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                companyID: 'NS-ACME',
            });
        });
    });

    describe('arePoliciesAccountingCompatible', () => {
        it('matches the design doc scenarios that should be INCOMPATIBLE', () => {
            const empty = createRandomPolicy(0);
            const empty2 = createRandomPolicy(1);
            const netsuiteAcme = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'ACME'});
            const netsuiteExpensivePie = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'EXPENSIVE-PIE'});
            const qbo = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'REALM-1'}});

            // Source connected to nothing, target connected to NetSuite
            expect(arePoliciesAccountingCompatible(empty, netsuiteAcme)).toBe(false);

            // Source connected to QBO, target connected to nothing
            expect(arePoliciesAccountingCompatible(qbo, empty2)).toBe(false);

            // Source connected to NetSuite Acme Corp, target connected to NetSuite ExpensivePie
            expect(arePoliciesAccountingCompatible(netsuiteAcme, netsuiteExpensivePie)).toBe(false);

            // Different connection names entirely
            expect(arePoliciesAccountingCompatible(qbo, netsuiteAcme)).toBe(false);
        });

        it('returns true when both policies have no accounting connection', () => {
            expect(arePoliciesAccountingCompatible(createRandomPolicy(0), createRandomPolicy(1))).toBe(true);
        });

        it('returns true when both policies are connected to the same account', () => {
            const a = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'SAME-ACCOUNT'});
            const b = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'SAME-ACCOUNT'});
            expect(arePoliciesAccountingCompatible(a, b)).toBe(true);
        });

        it('treats a missing companyID on either side as incompatible', () => {
            const knownAccount = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'KNOWN'});
            const unknownAccount = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {});
            expect(arePoliciesAccountingCompatible(knownAccount, unknownAccount)).toBe(false);
            expect(arePoliciesAccountingCompatible(unknownAccount, knownAccount)).toBe(false);
        });

        it('compares QBO realmIds correctly', () => {
            const qbo1 = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'R1'}});
            const qbo2 = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'R2'}});
            const qbo1Again = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'R1'}});

            expect(arePoliciesAccountingCompatible(qbo1, qbo2)).toBe(false);
            expect(arePoliciesAccountingCompatible(qbo1, qbo1Again)).toBe(true);
        });

        it('treats an unresolved target policy as incompatible', () => {
            const empty = createRandomPolicy(0);
            expect(arePoliciesAccountingCompatible(empty, undefined)).toBe(false);
            expect(arePoliciesAccountingCompatible(undefined, undefined)).toBe(false);
        });
    });

    describe('isCopyPolicySettingsPartEnabledOnSource', () => {
        const baseContext: CopyPolicySettingsSourceFeatureContext = {
            policy: createRandomPolicy(0),
            hasOverviewContent: true,
            shouldShowCurrency: false,
            memberCount: 2,
            hasAutomaticJoiningToCopy: false,
            categoriesCount: 1,
            totalTags: 1,
            reportFieldsCount: 1,
            taxesCount: 1,
            distanceRatesCount: 1,
            perDiemCount: 1,
            connectedIntegrationCount: 1,
            hasWorkflowRules: true,
            hasWorkspaceRules: true,
            codingRulesCount: 1,
            hasInvoiceConfiguration: true,
            isCollectPolicy: false,
        };

        it('shows overview only when it has content', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('overview', {...baseContext, hasOverviewContent: false})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('overview', baseContext)).toBe(true);
        });

        it('shows currency only when it has a target conflict', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('currency', baseContext)).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('currency', {...baseContext, shouldShowCurrency: true})).toBe(true);
        });

        it('shows members only when there is more than one member', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('members', {...baseContext, memberCount: 1})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('members', baseContext)).toBe(true);
        });

        it('shows members for a single member source when pre-approve join requests can be copied', () => {
            // Given a source with one member whose pre-approve join requests value differs from a target
            const context = {...baseContext, memberCount: 1, hasAutomaticJoiningToCopy: true};

            // When deciding whether to offer members
            const result = isCopyPolicySettingsPartEnabledOnSource('members', context);

            // Then members is offered, because the backend copies the value with members
            expect(result).toBe(true);
        });

        it('shows categories when the source has categories', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('categories', {...baseContext, categoriesCount: 0})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('categories', baseContext)).toBe(true);
        });

        it('shows per diem when rates exist', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('perDiem', {...baseContext, perDiemCount: 0})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('perDiem', baseContext)).toBe(true);
        });

        it('shows merchant rules only when coding rules exist and not collect', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('codingRules', {...baseContext, codingRulesCount: 0})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('codingRules', {...baseContext, isCollectPolicy: true})).toBe(false);
            expect(isCopyPolicySettingsPartEnabledOnSource('codingRules', baseContext)).toBe(true);
        });

        it.each<NonNullable<Policy['rules']>>([
            {codingRules: {legacy: {filters: {left: 'merchant', operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Coffee'}}}},
            {approvalRules: [{approver: 'member@example.com', applyWhen: []}]},
            {expenseRules: [{tax: {[TAX_FIELD_ID]: {externalID: 'VAT'}}, applyWhen: []}]},
        ])('offers Merchant rules for legacy policy rule groups without rules_ entries: %j', (rules) => {
            // Given a workspace whose saved rules have not been migrated into rules_.
            const context = {...baseContext, codingRulesCount: 0, policy: {...createRandomPolicy(0), rules}};

            // When availability is checked for Control and Collect targets.
            const controlAvailable = isCopyPolicySettingsPartEnabledOnSource('codingRules', context);
            const collectAvailable = isCopyPolicySettingsPartEnabledOnSource('codingRules', {...context, isCollectPolicy: true});

            // Then legacy groups remain selectable while retaining the existing plan restriction.
            expect(controlAvailable).toBe(true);
            expect(collectAvailable).toBe(false);
        });

        it('hides travel when the source policy does not have travel enabled', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('travel', baseContext)).toBe(false);

            const travelPolicy = createRandomPolicy(3);
            travelPolicy.isTravelEnabled = true;
            expect(isCopyPolicySettingsPartEnabledOnSource('travel', {...baseContext, policy: travelPolicy})).toBe(true);
        });

        it('shows receipt partners when the feature or Uber connection is enabled on the source', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('receiptPartners', baseContext)).toBe(false);

            const enabledOnlyPolicy = createRandomPolicy(9);
            enabledOnlyPolicy.receiptPartners = {enabled: true};
            expect(isCopyPolicySettingsPartEnabledOnSource('receiptPartners', {...baseContext, policy: enabledOnlyPolicy})).toBe(true);

            const connectedUberPolicy = createRandomPolicy(10);
            connectedUberPolicy.receiptPartners = {uber: {organizationID: 'org-123', organizationName: 'Acme Uber'}};
            expect(isCopyPolicySettingsPartEnabledOnSource('receiptPartners', {...baseContext, policy: connectedUberPolicy})).toBe(true);
        });

        it('describes receipt partners with the connected Uber organization name', () => {
            const policy = createRandomPolicy(11);
            policy.receiptPartners = {enabled: true, uber: {organizationName: 'Acme Uber Org'}};

            expect(getReceiptPartnersCopySettingsDescription(policy, translateLocal)).toBe('Acme Uber Org');
        });

        it('shows time tracking only when the feature is enabled on the source', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('timeTracking', baseContext)).toBe(false);

            const timeTrackingPolicy = createRandomPolicy(5);
            timeTrackingPolicy.units = {time: {enabled: true, rate: 75}};
            expect(isCopyPolicySettingsPartEnabledOnSource('timeTracking', {...baseContext, policy: timeTrackingPolicy})).toBe(true);

            const disabledWithRatePolicy = createRandomPolicy(6);
            disabledWithRatePolicy.units = {time: {enabled: false, rate: 50}};
            expect(isCopyPolicySettingsPartEnabledOnSource('timeTracking', {...baseContext, policy: disabledWithRatePolicy})).toBe(false);
        });

        it('describes time tracking without currency when a default rate exists', () => {
            const policy = createRandomPolicy(7);
            policy.units = {time: {enabled: true, rate: 75}};

            expect(getTimeTrackingCopySettingsDescription(policy, translateLocal)).toBe(
                `${translateLocal('common.enabled')}, ${translateLocal('workspace.moreFeatures.timeTracking.defaultHourlyRate')}: 75`,
            );
        });

        it('describes time tracking as enabled when no default rate is set', () => {
            const policy = createRandomPolicy(8);
            policy.units = {time: {enabled: true}};

            expect(getTimeTrackingCopySettingsDescription(policy, translateLocal)).toBe(translateLocal('common.enabled'));
        });

        it('hides distance rates when the feature flag is off even if rates exist', () => {
            expect(isCopyPolicySettingsPartEnabledOnSource('distanceRates', baseContext)).toBe(false);

            const distancePolicy = createRandomPolicy(4);
            distancePolicy.areDistanceRatesEnabled = true;
            expect(isCopyPolicySettingsPartEnabledOnSource('distanceRates', {...baseContext, policy: distancePolicy})).toBe(true);
        });

        it('shows invoices only when the feature is enabled and has invoice configuration', () => {
            const invoicePolicy = createRandomPolicy(12);
            invoicePolicy.areInvoicesEnabled = true;

            expect(isCopyPolicySettingsPartEnabledOnSource('invoices', {...baseContext, policy: invoicePolicy, hasInvoiceConfiguration: true})).toBe(true);
            expect(isCopyPolicySettingsPartEnabledOnSource('invoices', {...baseContext, policy: invoicePolicy, hasInvoiceConfiguration: false})).toBe(false);

            const disabledInvoicePolicy = createRandomPolicy(13);
            disabledInvoicePolicy.areInvoicesEnabled = false;
            expect(isCopyPolicySettingsPartEnabledOnSource('invoices', {...baseContext, policy: disabledInvoicePolicy, hasInvoiceConfiguration: true})).toBe(false);
        });
    });

    describe('isTargetCompatibleForAccountingPart', () => {
        const empty = createRandomPolicy(0);
        const empty2 = createRandomPolicy(1);
        const netsuiteAcme = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'ACME'});
        const netsuiteExpensivePie = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'EXPENSIVE-PIE'});
        const netsuiteAcmeAgain = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'ACME'});
        const qbo = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.QBO, {config: {realmId: 'REALM-1'}});

        it('allows install: source connected, target unconnected', () => {
            expect(isTargetCompatibleForAccountingPart(netsuiteAcme, empty)).toBe(true);
        });

        it('allows both unconnected', () => {
            expect(isTargetCompatibleForAccountingPart(empty, empty2)).toBe(true);
        });

        it('allows same connection on both sides', () => {
            expect(isTargetCompatibleForAccountingPart(netsuiteAcme, netsuiteAcmeAgain)).toBe(true);
        });

        it('rejects swap: target connected to a different account', () => {
            expect(isTargetCompatibleForAccountingPart(netsuiteAcme, netsuiteExpensivePie)).toBe(false);
        });

        it('rejects swap: target connected to a different integration', () => {
            expect(isTargetCompatibleForAccountingPart(netsuiteAcme, qbo)).toBe(false);
        });

        it('rejects wipe: source unconnected, target connected', () => {
            expect(isTargetCompatibleForAccountingPart(empty, netsuiteAcme)).toBe(false);
        });

        it('treats unresolved target as incompatible', () => {
            expect(isTargetCompatibleForAccountingPart(netsuiteAcme, undefined)).toBe(false);
        });
    });

    describe('areAllTargetsCompatibleForAccountingPart', () => {
        it('returns true when every target is unconnected (install on all)', () => {
            const source = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'ACME'});
            const t1 = createRandomPolicy(1);
            const t2 = createRandomPolicy(2);
            expect(areAllTargetsCompatibleForAccountingPart(source, [t1, t2])).toBe(true);
        });

        it('returns false when any target is connected to a different account', () => {
            const source = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'ACME'});
            const ok = createRandomPolicy(1);
            const bad = makePolicyWithConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, {accountID: 'PIE'});
            expect(areAllTargetsCompatibleForAccountingPart(source, [ok, bad])).toBe(false);
        });
    });

    describe('areAllTargetsAccountingCompatible', () => {
        it('returns false when any target policy is unresolved', () => {
            const empty = createRandomPolicy(0);
            const loaded = createRandomPolicy(1);
            expect(areAllTargetsAccountingCompatible(empty, [loaded, undefined])).toBe(false);
        });

        it('returns true when every loaded target is compatible', () => {
            const empty = createRandomPolicy(0);
            const targetA = createRandomPolicy(1);
            const targetB = createRandomPolicy(2);
            expect(areAllTargetsAccountingCompatible(empty, [targetA, targetB])).toBe(true);
        });
    });

    describe('hasAutomaticJoiningToCopy', () => {
        function makePolicyWithAutomaticJoining(id: number, automaticJoiningEnabled: boolean | undefined): Policy {
            return {...createRandomPolicy(id, CONST.POLICY.TYPE.CORPORATE), automaticJoiningEnabled};
        }

        it('returns true for a new workspace when the source has pre-approval off', () => {
            // Given a source with pre-approval off
            const source = makePolicyWithAutomaticJoining(0, false);

            // When duplicating it into a new workspace, which starts with pre-approval on
            const result = hasAutomaticJoiningToCopy(source, [undefined], true);

            // Then there is a value to copy
            expect(result).toBe(true);
        });

        it('returns false for a new workspace when the source has pre-approval on', () => {
            // Given a source with pre-approval on
            const source = makePolicyWithAutomaticJoining(0, true);

            // When duplicating it into a new workspace, which already starts with pre-approval on
            const result = hasAutomaticJoiningToCopy(source, [undefined], true);

            // Then copying would change nothing
            expect(result).toBe(false);
        });

        it('returns true when an existing target has pre-approval off and the source has it on', () => {
            // Given a source with pre-approval on and one of two targets with it off
            const source = makePolicyWithAutomaticJoining(0, true);
            const targets = [makePolicyWithAutomaticJoining(1, true), makePolicyWithAutomaticJoining(2, false)];

            // When copying settings into the existing targets
            const result = hasAutomaticJoiningToCopy(source, targets, false);

            // Then the source value can still be copied into the target that differs
            expect(result).toBe(true);
        });

        it('returns false when every existing target already matches the source', () => {
            // Given a source and targets that all have pre-approval off
            const source = makePolicyWithAutomaticJoining(0, false);
            const targets = [makePolicyWithAutomaticJoining(1, false)];

            // When copying settings into the existing targets
            const result = hasAutomaticJoiningToCopy(source, targets, false);

            // Then copying would change nothing
            expect(result).toBe(false);
        });

        it('treats a missing value as off', () => {
            // Given policies without the value, which the backend treats as off
            const missingSource = makePolicyWithAutomaticJoining(0, undefined);
            const onSource = makePolicyWithAutomaticJoining(0, true);
            const missingTarget = makePolicyWithAutomaticJoining(1, undefined);

            // When comparing them with policies that have it on or off
            const newPolicyResult = hasAutomaticJoiningToCopy(missingSource, [undefined], true);
            const offTargetResult = hasAutomaticJoiningToCopy(missingSource, [makePolicyWithAutomaticJoining(1, false)], false);
            const onSourceResult = hasAutomaticJoiningToCopy(onSource, [missingTarget], false);

            // Then a missing value differs from on and matches off
            expect(newPolicyResult).toBe(true);
            expect(offTargetResult).toBe(false);
            expect(onSourceResult).toBe(true);
        });

        it('returns false when the source is not loaded', () => {
            // Given no source policy yet
            // When copying into a new workspace
            const result = hasAutomaticJoiningToCopy(undefined, [undefined], true);

            // Then there is nothing to copy
            expect(result).toBe(false);
        });
    });

    describe('hasCurrencyConflictWithAnyTarget', () => {
        it('returns true when any target has a different currency', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, false);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, false);
            expect(hasCurrencyConflictWithAnyTarget(source, [target])).toBe(true);
        });

        it('returns true when source and target both have bank accounts with different currencies', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, true);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, true);
            expect(hasCurrencyConflictWithAnyTarget(source, [target])).toBe(true);
        });

        it('returns false when all targets share the source currency', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, false);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.USD, true);
            expect(hasCurrencyConflictWithAnyTarget(source, [target])).toBe(false);
        });
    });

    describe('isCurrencyBlockedByTargetBA', () => {
        it('returns true when a target has a BA with a different currency (Case 4)', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, false);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, true);
            expect(isCurrencyBlockedByTargetBA(source, [target])).toBe(true);
        });

        it('returns true when source and target both have bank accounts with different currencies', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, true);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, true);
            expect(isCurrencyBlockedByTargetBA(source, [target])).toBe(true);
        });

        it('returns false when a mismatched target has no bank account', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, false);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, false);
            expect(isCurrencyBlockedByTargetBA(source, [target])).toBe(false);
        });

        it('returns false when currencies match even if target has a BA', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, true);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.USD, true);
            expect(isCurrencyBlockedByTargetBA(source, [target])).toBe(false);
        });
    });

    describe('needsCurrencyForWorkflows', () => {
        it('returns true when source has BA and target has no BA with different currency (Case 6)', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, true);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, false);
            expect(needsCurrencyForWorkflows(source, [target])).toBe(true);
        });

        it('returns false when source has no bank account', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, false);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, false);
            expect(needsCurrencyForWorkflows(source, [target])).toBe(false);
        });

        it('returns false when target also has a bank account (Case 4)', () => {
            const source = makePolicyWithCurrency(0, CONST.CURRENCY.USD, true);
            const target = makePolicyWithCurrency(1, CONST.CURRENCY.EUR, true);
            expect(needsCurrencyForWorkflows(source, [target])).toBe(false);
        });
    });

    describe('FEATURE_ROWS', () => {
        it('has all copy-settings parts mapped to their respective translation keys', () => {
            const parts = FEATURE_ROWS.map((row) => row.part);
            expect(parts).toContain('overview');
            expect(parts).toContain('currency');
            expect(parts).toContain('members');
            expect(parts).toContain('reports');
            expect(parts).toContain('accounting');
            expect(parts).toContain('categories');
            expect(parts).toContain('tags');
            expect(parts).toContain('taxes');
            expect(parts).toContain('workflows');
            expect(parts).toContain('rules');
            expect(parts).toContain('codingRules');
            expect(parts).toContain('distanceRates');
            expect(parts).toContain('perDiem');
            expect(parts).toContain('invoices');
            expect(parts).toContain('travel');
            expect(parts).toContain('timeTracking');
            expect(parts).toContain('receiptPartners');
        });
    });

    describe('copy-settings upgrade eligibility', () => {
        const collectTarget = (id: number) => createRandomPolicy(id, CONST.POLICY.TYPE.TEAM);
        const controlTarget = (id: number) => createRandomPolicy(id, CONST.POLICY.TYPE.CORPORATE);

        describe('getControlOnlySelectedParts', () => {
            it('returns the selected parts a Collect target cannot access', () => {
                const result = getControlOnlySelectedParts([collectTarget(1)], ['perDiem', 'categories'] as Part[]);
                expect(result).toEqual(expect.arrayContaining(['perDiem']));
                expect(result).not.toContain('categories');
            });

            it('returns nothing when no selected part is Control-only', () => {
                expect(getControlOnlySelectedParts([collectTarget(1)], ['categories', 'tags'] as Part[])).toEqual([]);
            });

            it('treats rules as Control-only, since a Collect target cannot receive a Control rules configuration', () => {
                // Given a Collect target and the rules part selected
                // When the Control-only parts are computed
                // Then rules is returned, so the Upgrade step is offered instead of a copy the backend rejects
                expect(getControlOnlySelectedParts([collectTarget(1)], ['rules'] as Part[])).toEqual(['rules']);
            });

            it('treats coding rules as Control-only, since they copy the same Control-only policy fields', () => {
                // Given a Collect target and the codingRules part selected
                // When the Control-only parts are computed
                // Then codingRules is returned, because it maps to the same rules configuration as the rules part
                expect(getControlOnlySelectedParts([collectTarget(1)], ['codingRules'] as Part[])).toEqual(['codingRules']);
            });

            it('does not treat rules as Control-only when every target is already Control', () => {
                // Given only a Control target
                // When the Control-only parts are computed
                // Then nothing is returned, so the flow goes straight to Confirm
                expect(getControlOnlySelectedParts([controlTarget(1)], ['rules', 'codingRules'] as Part[])).toEqual([]);
            });

            it('treats invoices as Control-only when source policy has invoice fields enabled', () => {
                const sourcePolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: true};
                const result = getControlOnlySelectedParts([collectTarget(1)], ['invoices'] as Part[], sourcePolicy);
                expect(result).toContain('invoices');
            });

            it('does not treat invoices as Control-only when source policy has no invoice fields', () => {
                const sourcePolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: false};
                const result = getControlOnlySelectedParts([collectTarget(1)], ['invoices'] as Part[], sourcePolicy);
                expect(result).not.toContain('invoices');
            });

            it('returns nothing when there are no Collect targets', () => {
                expect(getControlOnlySelectedParts([controlTarget(1)], ['perDiem'] as Part[])).toEqual([]);
            });
        });

        describe('getCollectTargetsToUpgrade', () => {
            it('returns every Collect target when a Control-only part is selected', () => {
                const collectA = collectTarget(1);
                const collectB = collectTarget(2);
                const result = getCollectTargetsToUpgrade([collectA, collectB, controlTarget(3)], ['perDiem'] as Part[]);
                expect(result).toHaveLength(2);
                expect(result.map((policy) => policy.id)).toEqual(expect.arrayContaining([collectA.id, collectB.id]));
            });

            it('returns nothing when no Control-only part is selected', () => {
                expect(getCollectTargetsToUpgrade([collectTarget(1)], ['categories'] as Part[])).toEqual([]);
            });

            it('ignores unresolved targets', () => {
                expect(getCollectTargetsToUpgrade([undefined, controlTarget(1)], ['perDiem'] as Part[])).toEqual([]);
            });
        });

        describe('shouldShowCopyPolicySettingsUpgradeStep', () => {
            it('is true when a Control-only part targets a Collect workspace', () => {
                expect(shouldShowCopyPolicySettingsUpgradeStep([collectTarget(1)], ['perDiem'] as Part[])).toBe(true);
            });

            it('is false when every target is already Control', () => {
                expect(shouldShowCopyPolicySettingsUpgradeStep([controlTarget(1)], ['perDiem'] as Part[])).toBe(false);
            });

            it('is false when no Control-only part is selected', () => {
                expect(shouldShowCopyPolicySettingsUpgradeStep([collectTarget(1)], ['categories'] as Part[])).toBe(false);
            });

            it('is true when rules target a Collect workspace', () => {
                // Given a Collect target and the rules part selected
                // When the upgrade step gate is evaluated
                // Then it is true, so Select settings routes to Upgrade rather than Confirm
                expect(shouldShowCopyPolicySettingsUpgradeStep([collectTarget(1)], ['rules'] as Part[])).toBe(true);
            });
        });
    });
});
