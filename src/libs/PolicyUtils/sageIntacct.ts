/**
 * Sage Intacct entity name and the bank, expense, vendor, and credit-card option lists.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {SelectorType} from '@components/SelectionScreen';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {SageIntacctMappingName, SageIntacctMappingType} from '@src/types/onyx/Policy';

const {MAPPINGS} = CONST.SAGE_INTACCT_CONFIG;

/**
 * Tasks and cost types are imported in one tag list, combined with the mapping they belong to. The server rejects them
 * unless that mapping is imported as tags, and turns them off when it stops being imported as tags.
 */
const REQUIRED_MAPPINGS: Partial<Record<SageIntacctMappingName, SageIntacctMappingName>> = {
    [MAPPINGS.TASKS]: MAPPINGS.PROJECTS,
    [MAPPINGS.COST_TYPES]: MAPPINGS.TASKS,
};

/**
 * @returns the mapping that must be imported as tags before this one can be imported, if any
 */
function getRequiredSageIntacctMapping(mappingName: SageIntacctMappingName): SageIntacctMappingName | undefined {
    return REQUIRED_MAPPINGS[mappingName];
}

/**
 * @returns the imported mappings that can't stay on without this one, directly or through another mapping
 */
function getImportedDependentSageIntacctMappings(mappingName: SageIntacctMappingName, mappings: SageIntacctMappingType | undefined): SageIntacctMappingName[] {
    const directDependents = Object.values(MAPPINGS).filter((name) => REQUIRED_MAPPINGS[name] === mappingName);
    return directDependents.flatMap((name) => [name, ...getImportedDependentSageIntacctMappings(name, mappings)]).filter((name) => mappings?.[name] === CONST.SAGE_INTACCT_MAPPING_VALUE.TAG);
}

/**
 * Every company has the standard dimensions, but only some use tasks and cost types.
 */
function isSageIntacctMappingAvailable(policy: Policy | undefined, mappingName: SageIntacctMappingName): boolean {
    const availableDimensions = policy?.connections?.intacct?.data?.availableDimensions;
    switch (mappingName) {
        case MAPPINGS.TASKS:
            return !!availableDimensions?.tasks;
        case MAPPINGS.COST_TYPES:
            return !!availableDimensions?.costTypes;
        default:
            return true;
    }
}

function getCurrentSageIntacctEntityName(policy: Policy | undefined, defaultNameIfNoEntity: string): string | undefined {
    const currentEntityID = policy?.connections?.intacct?.config?.entity;
    if (!currentEntityID) {
        return defaultNameIfNoEntity;
    }
    const entities = policy?.connections?.intacct?.data?.entities;
    return entities?.find((entity) => entity.id === currentEntityID)?.name;
}

function getSageIntacctBankAccounts(policy?: Policy, selectedBankAccountId?: string): SelectorType[] {
    const bankAccounts = policy?.connections?.intacct?.data?.bankAccounts ?? [];
    return (bankAccounts ?? []).map(({id, name}) => ({
        value: id,
        text: name,
        keyForList: id,
        isSelected: selectedBankAccountId === id,
    }));
}

function getSageIntacctExpenseAccounts(policy: Policy | undefined, selectedExpenseAccountID: string | undefined): SelectorType[] {
    const expenseAccounts = policy?.connections?.intacct?.data?.expenseAccounts ?? [];
    return expenseAccounts.map(({id, name}) => ({
        value: id,
        text: name,
        keyForList: id,
        isSelected: selectedExpenseAccountID === id,
    }));
}

function getSageIntacctVendors(policy?: Policy, selectedVendorId?: string, localeCompare?: LocaleContextProps['localeCompare']): SelectorType[] {
    const vendors = policy?.connections?.intacct?.data?.vendors ?? [];
    const sortedVendors = localeCompare ? [...vendors].sort((a, b) => localeCompare(a.value ?? '', b.value ?? '') || localeCompare(a.id, b.id)) : vendors;
    return sortedVendors.map(({id, value}) => ({
        value: id,
        text: value,
        keyForList: id,
        isSelected: selectedVendorId === id,
    }));
}

function getSageIntacctNonReimbursableActiveDefaultVendor(policy?: Policy): string | undefined {
    const {
        nonReimbursableCreditCardChargeDefaultVendor: creditCardDefaultVendor,
        nonReimbursableVendor: expenseReportDefaultVendor,
        nonReimbursable,
    } = policy?.connections?.intacct?.config.export ?? {};

    return nonReimbursable === CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE ? creditCardDefaultVendor : expenseReportDefaultVendor;
}

function getSageIntacctCreditCards(policy?: Policy, selectedAccount?: string): SelectorType[] {
    const creditCards = policy?.connections?.intacct?.data?.creditCards ?? [];
    return creditCards.map(({name}) => ({
        value: name,
        text: name,
        keyForList: name,
        isSelected: name === selectedAccount,
    }));
}

export {
    getRequiredSageIntacctMapping,
    getImportedDependentSageIntacctMappings,
    isSageIntacctMappingAvailable,
    getCurrentSageIntacctEntityName,
    getSageIntacctBankAccounts,
    getSageIntacctExpenseAccounts,
    getSageIntacctVendors,
    getSageIntacctNonReimbursableActiveDefaultVendor,
    getSageIntacctCreditCards,
};
