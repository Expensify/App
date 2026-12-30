/** Measures looking up the vendor and the tag GL code of every loaded expense, as a sort of the expense table does. */
import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {getTagGLCode} from '@libs/PolicyUtils';
import {getSortedTransactionData} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyTagLists, PolicyTags} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import {measureFunction} from 'reassure';

import createRandomPolicy from '../utils/collections/policies';
import {buildTransactionRow} from '../utils/collections/searchListItems';
import createMock from '../utils/createMock';

const EXPENSE_COUNT = 1000;
const VENDOR_COUNT = 5000;
const TAG_COUNT = 2000;
const PARENT_TAG_COUNT = 50;
const GL_CODE = 'GL Code';
const RUNS = 8;
const WARMUP_RUNS = 1;
// One workspace for each measured run, one for the warm-up and one for the check of the result
const WORKSPACE_COUNT = RUNS + WARMUP_RUNS + 1;
const compare = new Intl.Collator(CONST.LOCALES.EN).compare;

const getVendorID = (index: number) => `vendor-${String(index).padStart(4, '0')}`;
const vendorIDs = Array.from({length: VENDOR_COUNT}, (_, index) => getVendorID(index));
const getVendorName = (vendorID: string) => `Name of ${vendorID}`;
// Since 7919 and 5,000 share no factors, each expense gets its own vendor, in mixed order.
const getExpenseVendorID = (expenseIndex: number) => getVendorID((expenseIndex * 7919) % VENDOR_COUNT);

const CONNECTION = CONST.POLICY.CONNECTIONS.NAME;

/** The vendor data of each case. A function, so that every workspace gets its own connection objects around the same lists. */
const xeroContacts = Object.fromEntries(vendorIDs.map((id) => [id, {id, name: getVendorName(id), email: ''}]));
const intacctVendors = vendorIDs.map((id) => ({id, name: id, value: getVendorName(id)}));
const zohoBooksVendors = vendorIDs.map((id) => ({id, name: getVendorName(id), isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR}));
const otherQBOVendors = vendorIDs.map((id) => ({id: `other-${id}`, name: `Other ${id}`, currency: CONST.CURRENCY.USD, email: ''}));

const vendorCases: Array<{name: string; buildConnections: () => Connections}> = [
    {name: 'Xero contacts', buildConnections: () => createMock<Connections>({[CONNECTION.XERO]: {config: {isConfigured: true}, data: {contacts: xeroContacts}}})},
    {
        name: 'Sage Intacct vendors',
        buildConnections: () =>
            createMock<Connections>({
                [CONNECTION.SAGE_INTACCT]: {config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}}, data: {vendors: intacctVendors}},
            }),
    },
    {
        name: 'Zoho Books vendors that are not in the active QuickBooks Online list',
        buildConnections: () =>
            createMock<Connections>({
                [CONNECTION.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: otherQBOVendors},
                },
                [CONNECTION.ZOHO_BOOKS]: {config: {isConfigured: true}, data: {vendors: zohoBooksVendors}},
            }),
    },
];

test.each(vendorCases)(`sort ${EXPENSE_COUNT} expenses by vendor with ${VENDOR_COUNT} $name`, async ({name, buildConnections}) => {
    // Given expenses that each have their own vendor, in workspaces that no lookup has read yet. A sync or a settings change
    // gives a workspace new connection objects, so each run starts the way the first sort after such a change does.
    const workspaces = Array.from({length: WORKSPACE_COUNT}, (): TransactionListItemType[] => {
        const policy: Policy = {...createRandomPolicy(1), connections: buildConnections()};
        return Array.from({length: EXPENSE_COUNT}, (_, index) =>
            buildTransactionRow(index, String(index), {policy, comment: {vendor: {externalID: getExpenseVendorID(index), name: '', wasManuallySet: false}}}),
        );
    });
    const expectedOrder = Array.from({length: EXPENSE_COUNT}, (_, index) => index)
        .toSorted((a, b) => compare(getExpenseVendorID(a), getExpenseVendorID(b)))
        .map(String);
    let workspaceIndex = 0;

    // When the user sorts the expenses by vendor
    const sortExpenses = () =>
        getSortedTransactionData([...workspaces[workspaceIndex++ % WORKSPACE_COUNT]], compare, () => '', CONST.SEARCH.TABLE_COLUMNS.VENDOR, CONST.SEARCH.SORT_ORDER.ASC);
    const result = await measureFunction(sortExpenses, {runs: RUNS, warmupRuns: WARMUP_RUNS, writeFile: false});

    // Then the expenses are in the order of their vendor names
    expect(sortExpenses().map((row) => row.transactionID)).toEqual(expectedOrder);
    process.stdout.write(`${JSON.stringify({name, mean: result.meanDuration, durations: result.durations})}\n`);
});

test(`read the tag GL code of ${EXPENSE_COUNT} expenses with ${TAG_COUNT} dependent tags`, async () => {
    // Given a dependent tag list, whose tags are stored under their full path and not under their name
    const parentTags: PolicyTags = Object.fromEntries(
        Array.from({length: PARENT_TAG_COUNT}, (_, index) => [`Dept ${index}`, {name: `Dept ${index}`, enabled: true, [GL_CODE]: `1${index}`}]),
    );
    const getParentName = (tagIndex: number) => `Dept ${tagIndex % PARENT_TAG_COUNT}`;
    const getChildName = (tagIndex: number) => `Project ${Math.floor(tagIndex / PARENT_TAG_COUNT)}`;
    const buildChildTags = (): PolicyTags =>
        Object.fromEntries(
            Array.from({length: TAG_COUNT}, (_, index) => [
                `${getParentName(index)}:${getChildName(index)}`,
                {name: getChildName(index), enabled: true, [GL_CODE]: `9${index}`, rules: {parentTagsFilter: `^${getParentName(index)}$`}},
            ]),
        );
    // A tag change gives a level a new tags object, so each run starts with a level that no lookup has read yet
    const tagLists = Array.from({length: WORKSPACE_COUNT}, (): PolicyTagLists => ({
        Department: {name: 'Department', orderWeight: 0, required: false, tags: parentTags},
        Project: {name: 'Project', orderWeight: 1, required: false, tags: buildChildTags()},
    }));
    // Since 7919 and 2,000 share no factors, each expense gets its own tag, in mixed order.
    const expenseTags = Array.from({length: EXPENSE_COUNT}, (_, index) => (index * 7919) % TAG_COUNT).map((tagIndex) => `${getParentName(tagIndex)}:${getChildName(tagIndex)}`);
    let tagListsIndex = 0;

    // When the GL code of every expense's tag is read
    const readGLCodes = () => {
        const policyTagLists = tagLists[tagListsIndex++ % WORKSPACE_COUNT];
        return expenseTags.map((tag) => getTagGLCode(policyTagLists, tag));
    };
    const result = await measureFunction(readGLCodes, {runs: RUNS, warmupRuns: WARMUP_RUNS, writeFile: false});

    // Then every expense gets the code of its parent tag and of its own tag
    expect(readGLCodes()).toEqual(expenseTags.map((_, index) => `1${((index * 7919) % TAG_COUNT) % PARENT_TAG_COUNT}, 9${(index * 7919) % TAG_COUNT}`));
    process.stdout.write(`${JSON.stringify({name: 'tag GL code', mean: result.meanDuration, durations: result.durations})}\n`);
});
