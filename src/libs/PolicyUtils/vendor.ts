/**
 * Vendor-matching helpers for a policy: vendor-matching eligibility, the active integration's vendor list, and vendor display names.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {getAccountingIntegrationDisplayName, getQuickbooksOnlineIntegrationName} from '@libs/AccountingUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyVendor, PolicyVendors} from '@src/types/onyx';
import type {ConnectionName, Connections, CountVendor, Vendor} from '@src/types/onyx/Policy';
import type {TransactionCommentVendor} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getConnectedIntegration} from './connections';
import {isPolicyAdmin} from './permissions';

/**
 * True when the QBO connection is exporting non-reimbursables to a card account, which is the
 * mode that scopes the vendor field on QBO.
 */
function isQBOVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    const destination = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config?.nonReimbursableExpensesExportDestination;
    return destination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD || destination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD;
}

/**
 * True when the Sage Intacct connection is exporting non-reimbursables as Credit Card Charge, which
 * is the mode that scopes the vendor field on Intacct.
 */
function isIntacctVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]?.config?.export?.nonReimbursable === CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE;
}

/**
 * True when Xero is connected AND the connection is configured. Xero has no export-destination
 * enum (bank-transactions is the only non-reimbursable mode), so `config.isConfigured` is the
 * configuration gate — mirrors `Xero::hasVendorFeature` on the PHP side. The `isConfigured` check
 * matters because Integration-Server clears that flag during a Xero tenant switch while the old
 * tenant's `data.contacts` lingers until the next sync repopulates it; without the gate the
 * vendor picker would render stale contacts from the previous tenant and a user-pick during
 * that window would persist a now-invalid `comment.vendor.externalID` that flips inactive the
 * moment the new sync completes.
 *
 * This is the *eligibility* predicate used by `hasVendorFeature`, NOT the source predicate — on
 * dual-connected workspaces QBO/Intacct precedence still applies in `getMatchingVendors`.
 */
function isXeroVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.XERO]?.config?.isConfigured;
}

/**
 * True when Rillet is connected AND configured. Mirrors `Rillet::hasVendorFeature` on the PHP side.
 */
function isRilletVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.RILLET]?.config?.isConfigured;
}

function isDualEntryVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]?.config?.isConfigured;
}

function isBusinessCentralVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]?.config?.isConfigured;
}

/**
 * True when Campfire is connected AND configured.
 */
function isCampfireVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]?.config?.isConfigured;
}

/**
 * True when Zoho Books is connected AND configured.
 */
function isZohoBooksVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]?.config?.isConfigured;
}

/**
 * True when Digits is connected AND configured. Mirrors `Digits::hasVendorFeature` on the PHP side.
 */
function isDigitsVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.DIGITS]?.config?.isConfigured;
}

/**
 * True when COUNT is connected AND configured, the same rule as Digits.
 */
function isCountVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.COUNT]?.config?.isConfigured;
}

/**
 * True when a Certinia FFA connection is configured. Only FFA qualifies. A PSA connection's
 * account dimension is a PSA project rather than a vendor. A missing `hasPSA` flag is treated
 * as FFA, matching how the rest of the product reads it. Mirrors `FinancialForce::hasVendorFeature`
 * on the PHP side.
 */
function isCertiniaVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    const config = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.config;
    return config?.isConfigured === true && config?.hasPSA !== true;
}

/**
 * True when a Codat QBD connection is configured to export non-reimbursables as Credit Card Charge.
 * Strict: missing config, missing `apiProvider`, non-`"codat"`, or a non-CREDIT_CARD_CHARGE export
 * mode all return false. Legacy non-Codat QBD connections share the `quickbooksDesktop` key but
 * have no `apiProvider` and must be inactive.
 */
function isQuickbooksDesktopVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    const config = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBD]?.config;
    return (
        config?.apiProvider === CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT &&
        config?.export?.nonReimbursable === CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD
    );
}

/**
 * Returns true when NetSuite is verified, connected over REST (oauth2), and configured to export
 * non-reimbursable expenses as Credit Card Charges. Mirrors `NetSuite::hasVendorFeature` on the PHP side.
 */
function isNetSuiteVendorMatchingActive(policy: OnyxEntry<Policy>): boolean {
    const connection = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    if (!connection || connection.verified === false) {
        return false;
    }
    const optionsConfig = connection.options?.config;
    // NetSuite payloads can store authType under options.config or at the root config, so check both.
    const authType = optionsConfig?.authType ?? connection.config?.authType;
    return authType === CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2 && optionsConfig?.nonreimbursableExpensesExportDestination === CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE;
}

/**
 * Vendor matching feature gate. Returns true when a supported accounting integration is connected
 * with a non-reimbursable export type that scopes the vendor field. Mirrors the per-integration
 * `hasVendorFeature` checks on the PHP side so the App and backend agree on which workspaces see
 * the field.
 *
 * The `vendorMatching` beta only gates the integrations that haven't reached GA yet, so
 * `isVendorMatchingBetaEnabled` is consulted on every branch but QBO, Sage Intacct, Xero, Rillet, DualEntry, Campfire, Zoho Books, Digits, COUNT, Certinia and Business Central:
 *   - QBO (R1) with non-reimbursable export = Credit Card or Debit Card. GA, so no beta required
 *   - Sage Intacct (R2) with non-reimbursable export = Credit Card Charge. GA, so no beta required
 *   - Xero (R3) has no export destination enum, so a configured connection is enough. GA, so no beta required
 *   - Rillet (R4) configured connection. GA, so no beta required
 *   - DualEntry configured connection. GA, so no beta required
 *   - Business Central configured connection. GA, so no beta required
 *   - Campfire has no export destination enum, so a configured connection is enough. GA, so no beta required
 *   - Zoho Books has a single company card export type, so a configured connection is enough. GA, so no beta required
 *   - Digits only exports company cards as transactions, so a configured connection is enough. GA, so no beta required
 *   - COUNT configured connection, the same rule as Digits. GA, so no beta required
 *   - Certinia FFA configured connection. GA, so no beta required
 *   - QBD Codat + CREDIT_CARD_CHARGE export mode. Beta required
 */
function hasVendorFeature(policy: OnyxEntry<Policy>, isVendorMatchingBetaEnabled: boolean): boolean {
    if (!policy) {
        return false;
    }
    const netsuiteConnection = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    if (
        !!policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO] ||
        !!policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT] ||
        !!policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBD] ||
        (!!netsuiteConnection && netsuiteConnection.verified !== false) ||
        isXeroVendorMatchingActive(policy) ||
        isRilletVendorMatchingActive(policy) ||
        isDualEntryVendorMatchingActive(policy) ||
        isCampfireVendorMatchingActive(policy) ||
        isZohoBooksVendorMatchingActive(policy) ||
        isDigitsVendorMatchingActive(policy) ||
        isCountVendorMatchingActive(policy) ||
        isCertiniaVendorMatchingActive(policy) ||
        isBusinessCentralVendorMatchingActive(policy) ||
        !!getConnectedIntegration(policy, [CONST.POLICY.CONNECTIONS.NAME.ODOO])
    ) {
        return true;
    }
    return isVendorMatchingBetaEnabled && (isQuickbooksDesktopVendorMatchingActive(policy) || isNetSuiteVendorMatchingActive(policy));
}

/**
 * Search spans every workspace at once, so the vendor filter and column are offered when any workspace has the vendor feature.
 */
function hasVendorFeatureOnAnyPolicy(policies: OnyxCollection<Policy>, isVendorMatchingBetaEnabled: boolean): boolean {
    return Object.values(policies ?? {}).some((policy) => hasVendorFeature(policy, isVendorMatchingBetaEnabled));
}

/**
 * IDs of the workspaces that have the vendor feature, so the Search vendor filter only offers their vendor lists.
 */
function getVendorFeaturePolicyIDs(policies: OnyxCollection<Policy>, isVendorMatchingBetaEnabled: boolean): string[] {
    const policyIDs: string[] = [];
    for (const policy of Object.values(policies ?? {})) {
        if (policy?.id && hasVendorFeature(policy, isVendorMatchingBetaEnabled)) {
            policyIDs.push(policy.id);
        }
    }
    return policyIDs;
}

/**
 * Single source of truth for which connected integration scopes the vendor field for this workspace
 * (QBO, Sage Intacct, Xero, Rillet, DualEntry, Business Central, Campfire, Zoho Books, Digits, COUNT, Certinia, or QBD) and what its vendor list looks like. Returns `undefined` when no
 * vendor-matching integration is active OR when the active integration's list hasn't synced yet —
 * distinct from `[]` (loaded-empty). Lets callers tell "no vendors" from "not loaded".
 *
 * Selection mirrors `hasVendorFeature`: each branch is gated on the integration's own
 * non-reimbursable export destination, so a dual-connected workspace (e.g. mid-migration with stale
 * QBO data + active Intacct) returns vendors from the integration whose export mode actually drives
 * vendor matching, not whichever connection happens to be populated first.
 *
 * The shape is normalized to `Vendor` (id + name). For Intacct's `SageIntacctDataElementWithValue`,
 * the human-readable label lives in `value` (Intacct's `name` is an internal code), matching how
 * `getSageIntacctVendors` and `getDefaultVendorName` populate the existing Intacct export UI. Xero
 * stores suppliers as a keyed object at `connections.xero.data.contacts`, normalized here to the
 * same `Vendor` shape.
 */
/**
 * Returns the connection name whose export mode is currently scoping vendor matching for the
 * workspace, or undefined when none is. Callers that render vendor-matching UI should use this
 * to stay in sync with `getActiveVendorMatchingVendors` — picking a connection via a generic
 * "first accounting connection" lookup can mismatch when the workspace still has a stale
 * secondary connection attached.
 */
function getActiveVendorMatchingIntegration(policy: OnyxEntry<Policy>): ConnectionName | undefined {
    if (!policy) {
        return undefined;
    }
    if (isQBOVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.QBO;
    }
    if (isIntacctVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT;
    }
    if (isXeroVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.XERO;
    }
    if (isRilletVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.RILLET;
    }
    if (isDualEntryVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.DUALENTRY;
    }
    if (isCampfireVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
    }
    if (isZohoBooksVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS;
    }
    if (isDigitsVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.DIGITS;
    }
    if (isCountVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.COUNT;
    }
    if (isCertiniaVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.CERTINIA;
    }
    if (isBusinessCentralVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL;
    }
    if (isQuickbooksDesktopVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.QBD;
    }
    if (isNetSuiteVendorMatchingActive(policy)) {
        return CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
    }

    // Fall back to connected accounting integrations whose export mode does not export expense-level vendors.
    if (policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]) {
        return CONST.POLICY.CONNECTIONS.NAME.QBO;
    }
    if (policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]) {
        return CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT;
    }
    if (policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBD]) {
        return CONST.POLICY.CONNECTIONS.NAME.QBD;
    }
    const netsuiteConnection = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    if (netsuiteConnection && netsuiteConnection.verified !== false) {
        return CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
    }
    if (getConnectedIntegration(policy, [CONST.POLICY.CONNECTIONS.NAME.ODOO])) {
        return CONST.POLICY.CONNECTIONS.NAME.ODOO;
    }
    return undefined;
}

function getActiveVendorMatchingVendors(policy: OnyxEntry<Policy>): Vendor[] | undefined {
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    if (!policy || !activeIntegration) {
        return undefined;
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.QBO) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.data?.vendors;
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT) {
        const intacctVendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]?.data?.vendors;
        if (intacctVendors === undefined) {
            return undefined;
        }
        return intacctVendors.map((vendor) => ({
            id: vendor.id,
            name: vendor.value,
            currency: '',
            email: '',
        }));
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.XERO) {
        const xeroContacts = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.XERO]?.data?.contacts;
        if (!xeroContacts) {
            return undefined;
        }
        return Object.values(xeroContacts).map((contact) => ({id: contact.id, name: contact.name, currency: '', email: contact.email}));
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.RILLET) {
        const rilletVendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.RILLET]?.data?.vendors;
        if (rilletVendors === undefined) {
            return undefined;
        }
        return rilletVendors.map((vendor) => ({
            id: vendor.id,
            name: vendor.name,
            currency: '',
            email: vendor.email ?? '',
        }));
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.DUALENTRY) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]?.data?.vendors === undefined ? undefined : getDualEntryVendors(policy);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]?.data?.vendors === undefined ? undefined : getCampfireVendors(policy);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]?.data?.vendors === undefined ? undefined : getZohoBooksVendors(policy);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.DIGITS) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.DIGITS]?.data?.vendors === undefined ? undefined : getDigitsVendors(policy);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.COUNT) {
        return getCountVendorIndex(policy)?.vendors;
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.CERTINIA) {
        return policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.data?.vendors === undefined ? undefined : getCertiniaVendors(policy);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL) {
        const businessCentralVendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]?.data?.vendors;
        if (businessCentralVendors === undefined) {
            return undefined;
        }

        // A vendor blocked as `All` can't be used in Business Central, so coding an expense
        // to it would export to a record Business Central rejects.
        // `Payment` only blocks paying the vendor, and purchase invoices can still post
        return businessCentralVendors
            .filter((vendor) => vendor.blocked !== CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.ALL)
            .map((vendor) => ({
                id: vendor.id,
                name: vendor.name,
                currency: '',
                email: vendor.email,
            }));
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.QBD) {
        const vendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBD]?.data?.vendors;
        if (!Array.isArray(vendors)) {
            return undefined;
        }
        return vendors.filter((vendor) => !!vendor.id && vendor.name !== CONST.QBD_CREDIT_CARD_DEFAULT_VENDOR_NAME);
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.NETSUITE) {
        const vendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.options?.data?.vendors;
        if (!Array.isArray(vendors)) {
            return undefined;
        }
        return vendors.filter((vendor) => !!vendor.id).map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}));
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.ODOO) {
        const vendors = policy.connections?.[CONST.POLICY.CONNECTIONS.NAME.ODOO]?.data?.vendors;
        return Array.isArray(vendors) ? getOdooVendors(policy) : undefined;
    }
    return undefined;
}

type AccountingConnection = Connections[ConnectionName];

const activeVendorIndexes = new WeakMap<AccountingConnection, Map<string, Vendor>>();

/**
 * Adds the vendors of one list to an index by ID. The first vendor with an ID stays, the same one a search of the list
 * finds. Anything that isn't a list of vendors is left out, so one bad entry in a synced list doesn't break the lookups
 * of the other vendors.
 */
function addVendorsByID<TVendor extends {id: string}>(vendorsByID: Map<string, Vendor>, vendors: TVendor[] | undefined, toVendor: (vendor: TVendor) => Vendor) {
    if (!Array.isArray(vendors)) {
        return;
    }
    for (const vendor of vendors) {
        if (!vendor || vendorsByID.has(vendor.id)) {
            continue;
        }
        vendorsByID.set(vendor.id, toVendor(vendor));
    }
}

/**
 * Returns the index by ID of one connection's vendors, and builds it at the first lookup. The index is kept in `indexes`,
 * once per connection object: looking a vendor up for every expense row would otherwise rebuild or scan the list each time,
 * at a cost of rows × vendors. A sync or a settings change saves a new connection object, which gets its own entry. Any
 * other change to the workspace keeps the connection object, and its entry. While `getVendors` has no list yet, nothing is
 * kept and undefined is returned.
 */
function getVendorsByID<TVendor extends {id: string}>(
    indexes: WeakMap<AccountingConnection, Map<string, Vendor>>,
    connection: AccountingConnection | undefined,
    getVendors: () => TVendor[] | undefined,
    toVendor: (vendor: TVendor) => Vendor,
): Map<string, Vendor> | undefined {
    if (!connection) {
        return undefined;
    }
    const cachedVendorsByID = indexes.get(connection);
    if (cachedVendorsByID) {
        return cachedVendorsByID;
    }
    const vendors = getVendors();
    if (vendors === undefined) {
        return undefined;
    }
    const vendorsByID = new Map<string, Vendor>();
    addVendorsByID(vendorsByID, vendors, toVendor);
    indexes.set(connection, vendorsByID);
    return vendorsByID;
}

/**
 * The active integration's vendors by ID, for the lookups that violations, rule tables and lists of expenses make for every
 * row. Returns undefined until the vendor list has loaded. Xero and COUNT are not read from here: Xero contacts are stored
 * by ID, and COUNT has its own index.
 */
function getActiveVendorsByID(policy: OnyxEntry<Policy>, activeIntegration: ConnectionName | undefined): Map<string, Vendor> | undefined {
    return getVendorsByID(
        activeVendorIndexes,
        activeIntegration ? policy?.connections?.[activeIntegration] : undefined,
        () => getActiveVendorMatchingVendors(policy),
        (vendor) => vendor,
    );
}

/**
 * Returns the vendor list imported into the workspace from whichever connected integration scopes
 * the vendor field for this workspace (QBO, Sage Intacct, Xero, Rillet, DualEntry, Business Central, Campfire, Zoho Books, Digits, COUNT, Certinia, or QBD). Empty array when no integration
 * is connected or the sync hasn't populated vendors yet. Source of truth for the vendor selector
 * RHP and inactive-vendor lookups.
 */
function getMatchingVendors(policy: OnyxEntry<Policy>): Vendor[] {
    return getActiveVendorMatchingVendors(policy) ?? [];
}

/**
 * Sorts vendors alphabetically by name using the provided localeCompare.
 * Uses vendor id or externalID as a stable tie-breaker when names match.
 * Non-mutating: returns a new sorted array.
 */
function sortVendors<TVendor extends {id?: string; externalID?: string; name: string}>(vendors: TVendor[], localeCompare: LocaleContextProps['localeCompare']): TVendor[] {
    return [...vendors].sort((a, b) => {
        const nameComparison = localeCompare(a.name ?? '', b.name ?? '');
        if (nameComparison !== 0) {
            return nameComparison;
        }
        const keyA = a.id ?? a.externalID;
        const keyB = b.id ?? b.externalID;
        if (!keyA || !keyB) {
            return 0;
        }
        return localeCompare(keyA, keyB);
    });
}

/**
 * Resolves the configured default vendor ID for the active integration that supports vendor enablement.
 * Returns undefined if no default vendor is configured or if the integration does not have an active default fallback.
 */
function getDefaultVendorID(policy: OnyxEntry<Policy>, origin?: ConnectionName): string | undefined {
    const integrationOrigin = origin ?? getActiveVendorMatchingIntegration(policy);
    if (!policy?.connections || !integrationOrigin) {
        return undefined;
    }

    if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.QBO) {
        const qboConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config;
        if (qboConfig?.nonReimbursableExpensesExportDestination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD) {
            return qboConfig.nonReimbursableCreditCardDefaultVendor ?? undefined;
        }
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT) {
        const intacctConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]?.config;
        if (intacctConfig?.export?.nonReimbursable === CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE) {
            return intacctConfig.export.nonReimbursableCreditCardChargeDefaultVendor ?? undefined;
        }
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.XERO) {
        const xeroConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.XERO]?.config;
        return xeroConfig?.defaultVendor ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.RILLET) {
        const rilletConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.RILLET]?.config;
        return rilletConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.DUALENTRY) {
        const dualentryConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]?.config;
        return dualentryConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE) {
        const campfireConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]?.config;
        return campfireConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS) {
        const zohoBooksConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]?.config;
        return zohoBooksConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.DIGITS) {
        const digitsConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.DIGITS]?.config;
        return digitsConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.COUNT) {
        const countConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.COUNT]?.config;
        return countConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL) {
        const businessCentralConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]?.config;
        return businessCentralConfig?.export?.defaultVendorID ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.CERTINIA) {
        const certiniaConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.config;
        return certiniaConfig?.export?.vendorAccount ?? undefined;
    } else if (integrationOrigin === CONST.POLICY.CONNECTIONS.NAME.NETSUITE) {
        const netsuiteConfig = policy.connections[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.options?.config;
        return netsuiteConfig?.defaultVendor ?? undefined;
    }

    return undefined;
}

/**
 * True only when the active vendor-matching integration's vendor list has been written to Onyx —
 * including the loaded-but-empty case. Lets callers distinguish "vendor not in list" (the
 * inactive-vendor case) from "vendor list hasn't synced yet" (a transient render before Onyx
 * hydrates), so the inactive-vendor copy isn't shown against an unloaded list.
 */
function isMatchingVendorListLoaded(policy: OnyxEntry<Policy>): boolean {
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    // Violations ask this for every expense, so no list is built to answer it
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.XERO) {
        return !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.XERO]?.data?.contacts;
    }
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.COUNT) {
        return getCountVendorIndex(policy) !== undefined;
    }
    return getActiveVendorsByID(policy, activeIntegration) !== undefined;
}

/**
 * Look up a single matching vendor by `externalID`, scoped to the active vendor-matching
 * integration. Returns undefined when the ID isn't found in the active list (the inactive-vendor
 * violation case — see `getViolationsOnyxData`).
 */
function getMatchingVendorByID(policy: OnyxEntry<Policy>, vendorID: string | undefined): Vendor | undefined {
    if (!vendorID) {
        return undefined;
    }
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    // Expense rows and rule tables look vendors up one at a time, so COUNT vendors are read from an index instead of scanning the list per lookup
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.COUNT) {
        return getCountVendorIndex(policy)?.vendorsByID.get(vendorID);
    }
    // Xero stores its contacts by their ID, so the contact is read by its key and no list is built or kept
    if (activeIntegration === CONST.POLICY.CONNECTIONS.NAME.XERO) {
        // Only a contact stored under its own ID counts, which also rejects inherited keys such as `constructor`
        const supplier = getXeroSupplierByID(policy, vendorID);
        return supplier?.id === vendorID ? supplier : undefined;
    }
    return getActiveVendorsByID(policy, activeIntegration)?.get(vendorID);
}

// Kept apart from the active vendors: the active list leaves some vendors of its connection out, such as blocked Business Central ones
const connectionVendorIndexes = new WeakMap<AccountingConnection, Map<string, Vendor>>();

/** Looks a vendor up in all the vendors of one connection, for an expense whose vendor has left the active list */
function getConnectionVendorByID<TVendor extends {id: string}>(
    connection: AccountingConnection | undefined,
    vendorID: string,
    getVendors: () => TVendor[] | undefined,
    toVendor: (vendor: TVendor) => Vendor,
): Vendor | undefined {
    return getVendorsByID(connectionVendorIndexes, connection, getVendors, toVendor)?.get(vendorID);
}

/**
 * Resolve a stored vendor ID to a display vendor. Prefers the active vendor-matching integration
 * (delegating to `getMatchingVendors`) so a freshly-selected vendor in the dual-connected state
 * never gets overshadowed by a stale entry with the same ID on the inactive integration. Falls
 * back to a permissive search across every connection's vendor data (QBO then Intacct) so
 * historical lookups keep working after an admin switches the workspace's non-reimbursable export
 * mode away from the vendor-matching mode — rendering a vendor name stored on a past transaction
 * or modified-expense action must not regress to the raw external ID. Use `getMatchingVendorByID`
 * instead when the caller is enforcing the active-integration scope (e.g. the inactive-vendor
 * violation check).
 */
function findVendorByID(policy: OnyxEntry<Policy>, vendorID: string | undefined): Vendor | undefined {
    if (!policy || !vendorID) {
        return undefined;
    }
    const activeMatch = getMatchingVendorByID(policy, vendorID);
    if (activeMatch) {
        return activeMatch;
    }
    // Each connection is read only when the search reaches it, and the search stops at the first one that has the vendor
    const connections = policy.connections;
    const qbo = connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO];
    const intacct = connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT];
    const rillet = connections?.[CONST.POLICY.CONNECTIONS.NAME.RILLET];
    const businessCentral = connections?.[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL];
    const qbd = connections?.[CONST.POLICY.CONNECTIONS.NAME.QBD];
    const netsuite = connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    return (
        getConnectionVendorByID(
            qbo,
            vendorID,
            () => qbo?.data?.vendors,
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            intacct,
            vendorID,
            () => intacct?.data?.vendors,
            (vendor) => ({id: vendor.id, name: vendor.value, currency: '', email: ''}),
        ) ??
        // Xero contacts are stored by ID, so they are read by key
        getXeroSupplierByID(policy, vendorID) ??
        getConnectionVendorByID(
            rillet,
            vendorID,
            () => rillet?.data?.vendors,
            (vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}),
        ) ??
        // A blocked Business Central vendor is left out of the active list, but an expense coded to it earlier still shows its name
        getConnectionVendorByID(
            businessCentral,
            vendorID,
            () => businessCentral?.data?.vendors,
            (vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}),
        ) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE],
            vendorID,
            () => getCampfireVendors(policy),
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS],
            vendorID,
            () => getZohoBooksVendors(policy),
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.DIGITS],
            vendorID,
            () => getDigitsVendors(policy),
            (vendor) => vendor,
        ) ??
        getCountVendorIndex(policy)?.vendorsByID.get(vendorID) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY],
            vendorID,
            () => getDualEntryVendors(policy),
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA],
            vendorID,
            () => getCertiniaVendors(policy),
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            qbd,
            vendorID,
            () => qbd?.data?.vendors,
            (vendor) => vendor,
        ) ??
        getConnectionVendorByID(
            netsuite,
            vendorID,
            () => netsuite?.options?.data?.vendors,
            (vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}),
        ) ??
        getConnectionVendorByID(
            connections?.[CONST.POLICY.CONNECTIONS.NAME.ODOO],
            vendorID,
            () => getOdooVendors(policy),
            (vendor) => vendor,
        )
    );
}

/**
 * Display name of a transaction's vendor, or an empty string when none is assigned. The workspace's synced vendor list
 * wins so renames in the accounting system show through. The name stored on the transaction covers vendors since
 * removed from that list.
 */
function getVendorDisplayName(policy: OnyxEntry<Policy>, vendor: TransactionCommentVendor | undefined): string {
    if (!vendor?.externalID) {
        return '';
    }
    return findVendorByID(policy, vendor.externalID)?.name ?? vendor.name ?? '';
}

/**
 * Display name of a transaction's vendor, falling back to its stored externalID or an empty string when none is set.
 */
function getVendorDisplayNameOrID(policy: OnyxEntry<Policy>, vendor: TransactionCommentVendor | undefined): string {
    const vendorName = findVendorByID(policy, vendor?.externalID)?.name || vendor?.name;
    if (vendorName) {
        return vendorName;
    }
    if (vendor?.externalID) {
        return vendor.externalID;
    }
    return '';
}

/**
 * Resolves the text shown for a stored merchant-rule vendor ID. Prefer the active vendor-matching
 * source, use the unavailable label when its loaded list no longer contains the vendor, and retain
 * the stored ID only while an active source is still hydrating. This keeps every merchant-rule
 * surface consistent after an accounting connection is disconnected.
 */
function getVendorRuleDisplayValue(policy: OnyxEntry<Policy>, vendorID: string, unavailableLabel: string, noneLabel: string): string {
    // "None" is no vendor in any integration, so it never resolves to a name or reads as unavailable
    if (vendorID === CONST.RULES.VENDOR_ID_NONE) {
        return noneLabel;
    }

    const activeVendorName = getMatchingVendorByID(policy, vendorID)?.name;
    if (activeVendorName) {
        return activeVendorName;
    }

    if (isMatchingVendorListLoaded(policy)) {
        return unavailableLabel;
    }

    const historicalVendorName = findVendorByID(policy, vendorID)?.name;
    const hasActiveVendorMatchingSource = getActiveVendorMatchingIntegration(policy) !== undefined;
    return historicalVendorName ?? (hasActiveVendorMatchingSource ? vendorID : unavailableLabel);
}

/**
 * Source-specific empty state copy for the vendor selector when the active integration has zero vendors.
 */
function getVendorEmptyState(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate']): {title: string; subtitle: string} {
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    switch (activeIntegration) {
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return {
                title: translate('workspace.sageIntacct.noAccountsFound'),
                subtitle: translate('workspace.sageIntacct.noAccountsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.xero.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.RILLET:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.rillet.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.dualEntry.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.businessCentral.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.campfire.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.zohoBooks.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.digits.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.COUNT:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.count.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.certinia.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.qbd.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.netsuite.noVendorsFoundDescription'),
            };
        case CONST.POLICY.CONNECTIONS.NAME.QBO: {
            const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);
            return {
                title: translate('workspace.qbo.noAccountsFound'),
                subtitle: translate('workspace.qbo.noAccountsFoundDescription', integrationName),
            };
        }
        default:
            return {
                title: translate('workspace.common.noVendorsFound'),
                subtitle: translate('workspace.common.noVendorsFoundDescription'),
            };
    }
}

/**
 * Xero-scoped supplier list, normalized to the shared `Vendor` shape. Use this from Xero-specific
 * UI (the default-supplier picker, the Xero export config row) so the data source stays bound to
 * `connections.xero.data.contacts` regardless of whether QBO or Intacct is the *active* matching
 * source on a dual-connected workspace — `getMatchingVendors` is integration-priority-aware and
 * would return non-Xero vendors in that state, which is wrong for Xero-only controls.
 */
function getXeroSuppliers(policy: OnyxEntry<Policy>): Vendor[] {
    const contacts = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.XERO]?.data?.contacts;
    if (!contacts) {
        return [];
    }
    return Object.values(contacts).map((contact) => ({id: contact.id, name: contact.name, currency: '', email: contact.email}));
}

/** Campfire vendor matching uses only active vendor-type records, never customers or inactive vendors */
function getCampfireVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const vendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]?.data?.vendors;
    return (vendors ?? [])
        .filter((vendor) => !!vendor.id && vendor.isActive === true && vendor.vendorType === CONST.CAMPFIRE_VENDOR_TYPE.VENDOR)
        .map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}));
}

/**
 * Digits export settings and vendor matching use every cached vendor. Digits has no active flag or vendor type, and its
 * import already leaves out parties that are only customers.
 */
function getDigitsVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const vendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.DIGITS]?.data?.vendors;
    return (vendors ?? []).filter((vendor) => !!vendor.id).map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}));
}

type CountVendorIndex = {
    vendors: Vendor[];
    vendorsByID: Map<string, Vendor>;
};

const countVendorIndexes = new WeakMap<CountVendor[], CountVendorIndex>();

/**
 * Normalizes the synced COUNT vendors once per list and indexes them by ID. Lists of expenses show each row's vendor
 * name, so rebuilding or scanning the vendors on every lookup would cost rows × vendors. A new sync saves a new list,
 * which gets its own entry. Returns undefined until a sync has saved the vendors.
 */
function getCountVendorIndex(policy: OnyxEntry<Policy>): CountVendorIndex | undefined {
    const countVendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.COUNT]?.data?.vendors;
    if (!countVendors) {
        return undefined;
    }
    const cachedIndex = countVendorIndexes.get(countVendors);
    if (cachedIndex) {
        return cachedIndex;
    }
    // The backend only accepts active COUNT vendors, so inactive ones are left out of the pickers and of vendor matching
    const vendors = countVendors.filter((vendor) => !!vendor.id && vendor.isActive === true).map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: ''}));
    const index = {vendors, vendorsByID: new Map(vendors.map((vendor) => [vendor.id, vendor]))};
    countVendorIndexes.set(countVendors, index);
    return index;
}

/** The COUNT vendors that export settings and vendor matching use. Callers must not change the returned list, because it's shared */
function getCountVendors(policy: OnyxEntry<Policy>): Vendor[] {
    return getCountVendorIndex(policy)?.vendors ?? [];
}

/** Zoho Books export settings and vendor matching use only active vendor-type records, never customers or inactive vendors */
function getZohoBooksVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const vendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]?.data?.vendors;
    return (vendors ?? [])
        .filter((vendor) => !!vendor.id && vendor.isActive === true && vendor.vendorType === CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR)
        .map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}));
}

/** DualEntry export settings and expense matching must use vendors available to the selected company */
function getDualEntryVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const connection = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY];
    const companyID = connection?.config?.subsidiaryID;
    return (connection?.data?.vendors ?? [])
        .filter((vendor) => !!vendor.id && vendor.isActive === true && (!vendor.companyID || vendor.companyID === companyID))
        .map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: vendor.email ?? ''}));
}

/**
 * Certinia-scoped vendor list, normalized to the shared `Vendor` shape. Bound strictly to the FFA
 * connection's synced Salesforce vendor Accounts so Certinia-only controls stay on Certinia data
 * regardless of which integration is the active matching source.
 */
function getCertiniaVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const vendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.data?.vendors;
    return (vendors ?? []).map((vendor) => ({id: vendor.id, name: vendor.name, currency: '', email: ''}));
}

function getOdooVendors(policy: OnyxEntry<Policy>): Vendor[] {
    const vendors = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.ODOO]?.data?.vendors;
    if (!Array.isArray(vendors)) {
        return [];
    }
    return vendors
        .filter((vendor) => !!vendor.id)
        .map((vendor) => ({
            id: vendor.id,
            name: vendor.displayName || vendor.name,
            currency: '',
            email: vendor.email ?? '',
        }));
}

/**
 * Xero-scoped supplier lookup. Same rationale as `getXeroSuppliers`: bound strictly to Xero data
 * so the Xero export config display can never accidentally render a non-Xero vendor's name when
 * another integration is the active matching source.
 */
function getXeroSupplierByID(policy: OnyxEntry<Policy>, supplierID: string | undefined): Vendor | undefined {
    if (!supplierID) {
        return undefined;
    }
    const contact = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.XERO]?.data?.contacts?.[supplierID];
    return contact ? {id: contact.id, name: contact.name, currency: '', email: contact.email} : undefined;
}

/**
 * Returns whether QBO vendor creation is enabled for this workspace.
 */
function canCreateQuickbooksOnlineVendors(policy: OnyxEntry<Policy>): boolean {
    return isQBOVendorMatchingActive(policy) && !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config?.canCreateVendors;
}

/**
 * Returns whether Sage Intacct vendor creation is enabled for this workspace.
 */
function canCreateSageIntacctVendors(policy: OnyxEntry<Policy>): boolean {
    return isIntacctVendorMatchingActive(policy) && !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]?.config?.canCreateVendors;
}

/**
 * Returns whether NetSuite vendor creation is enabled for this workspace.
 */
function canCreateNetSuiteVendors(policy: OnyxEntry<Policy>): boolean {
    return isNetSuiteVendorMatchingActive(policy) && !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.options?.config?.canCreateVendors;
}

/**
 * Returns whether the current user can create a vendor on this workspace.
 */
function canCreatePolicyVendor(policy: OnyxEntry<Policy>, currentUserEmail?: string): boolean {
    if (!isPolicyAdmin(policy, currentUserEmail)) {
        return false;
    }
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    switch (activeIntegration) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return canCreateQuickbooksOnlineVendors(policy);
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return canCreateSageIntacctVendors(policy);
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return canCreateNetSuiteVendors(policy);
        default:
            return false;
    }
}

/**
 * Returns the display name of the integration used for creating vendors on this workspace.
 */
function getVendorCreationIntegrationName(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate']): string {
    const activeIntegration = getActiveVendorMatchingIntegration(policy);
    if (!activeIntegration) {
        return '';
    }
    return getAccountingIntegrationDisplayName(policy, activeIntegration, translate);
}

/**
 * Finds a vendor in policyVendors by trimmed, case-insensitive name across both enabled and disabled rows.
 */
function findVendorByName(policyVendors: OnyxEntry<PolicyVendors>, vendorName: string): PolicyVendor | undefined {
    const normalizedName = vendorName.trim().toLowerCase();
    if (!normalizedName || !policyVendors) {
        return undefined;
    }
    return Object.values(policyVendors).find((vendor) => vendor?.name?.trim().toLowerCase() === normalizedName);
}

/**
 * Whether a normalized vendor entry matches the workspace's configured default vendor ID.
 */
function isDefaultVendor(vendorKey: string, externalID: string | undefined, defaultVendorID: string | undefined): boolean {
    if (!defaultVendorID) {
        return false;
    }
    return vendorKey === defaultVendorID || (!!externalID && externalID === defaultVendorID);
}

/**
 * Whether a vendor entry's identifying fields are read-only.
 * Imported vendors are owned by the accounting sync, so every entry stays read-only until manually created vendors can opt into editing.
 */
function isVendorReadOnly(vendor: PolicyVendor | undefined): boolean {
    return !!vendor;
}

export {
    canCreatePolicyVendor,
    findVendorByID,
    findVendorByName,
    getVendorDisplayName,
    getVendorDisplayNameOrID,
    getVendorCreationIntegrationName,
    getActiveVendorMatchingIntegration,
    getMatchingVendorByID,
    getMatchingVendors,
    getDefaultVendorID,
    isDefaultVendor,
    isVendorReadOnly,
    sortVendors,
    getVendorEmptyState,
    getVendorRuleDisplayValue,
    getXeroSupplierByID,
    getXeroSuppliers,
    getDualEntryVendors,
    getCampfireVendors,
    getDigitsVendors,
    getCountVendors,
    getZohoBooksVendors,
    getCertiniaVendors,
    isQBOVendorMatchingActive,
    isIntacctVendorMatchingActive,
    isRilletVendorMatchingActive,
    isBusinessCentralVendorMatchingActive,
    isDualEntryVendorMatchingActive,
    isCertiniaVendorMatchingActive,
    isQuickbooksDesktopVendorMatchingActive,
    isNetSuiteVendorMatchingActive,
    isXeroVendorMatchingActive,
    hasVendorFeature,
    hasVendorFeatureOnAnyPolicy,
    getVendorFeaturePolicyIDs,
    isMatchingVendorListLoaded,
};
