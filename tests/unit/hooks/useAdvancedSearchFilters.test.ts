import {renderHook, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useAdvancedSearchFilters from '@hooks/useAdvancedSearchFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Log');

jest.mock('@src/libs/API', () => ({
    write: jest.fn(),
    makeRequestWithSideEffects: jest.fn(),
    read: jest.fn(),
}));

jest.mock('@src/libs/Navigation/Navigation', () => ({
    dismissModalWithReport: jest.fn(),
    getTopmostReportId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isDisplayedInModal: jest.fn(() => false),
}));

jest.mock('@hooks/useExportedToFilterOptions', () => ({
    __esModule: true,
    default: () => ({
        exportedToFilterOptions: [],
        connectedIntegrationNames: new Set<string>(),
    }),
}));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useFocusEffect: jest.fn(),
        useIsFocused: () => true,
        useRoute: () => jest.fn(),
        usePreventRemove: () => jest.fn(),
        useNavigation: () => ({
            navigate: jest.fn(),
            addListener: () => jest.fn(),
        }),
        createNavigationContainerRef: () => ({
            addListener: () => jest.fn(),
            removeListener: () => jest.fn(),
            isReady: () => jest.fn(),
            getCurrentRoute: () => jest.fn(),
            getState: () => jest.fn(),
        }),
        useNavigationState: () => ({
            routes: [],
        }),
    };
});

const mockUseShouldReturnTripRooms = jest.fn<boolean, [string | undefined]>(() => false);
jest.mock('@hooks/useShouldReturnTripRooms', () => ({
    __esModule: true,
    default: (type: string | undefined) => mockUseShouldReturnTripRooms(type),
}));

function wrapper({children}: {children: React.ReactNode}) {
    return React.createElement(LocaleContextProvider, null, children);
}

function buildPolicy(id: number, overrides: Partial<Policy>): Policy {
    return {
        ...createRandomPolicy(id, CONST.POLICY.TYPE.TEAM),
        pendingAction: undefined,
        ...overrides,
    };
}

function buildTagList(tagName: string): PolicyTagLists {
    return {
        Department: {
            name: 'Department',
            orderWeight: 0,
            required: false,
            tags: {
                [tagName]: {name: tagName, enabled: true, errors: null},
            },
        },
    };
}

describe('useAdvancedSearchFilters', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('workspace filter visibility', () => {
        it.each([
            {workspaceCount: 0, shouldShowWorkspace: false},
            {workspaceCount: 1, shouldShowWorkspace: true},
            {workspaceCount: 2, shouldShowWorkspace: true},
        ])('sets workspace filter visibility to $shouldShowWorkspace with $workspaceCount workspaces', async ({workspaceCount, shouldShowWorkspace}) => {
            // Given eligible workspaces so visibility depends on how many choices are available
            for (let id = 1; id <= workspaceCount; id++) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${id}`, buildPolicy(id, {role: CONST.POLICY.ROLE.ADMIN}));
            }
            await waitForBatchedUpdates();

            // When expense filters are built without automatically selecting a workspace
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            await waitForBatchedUpdates();

            // Then even a single workspace can be selected, but an empty picker is not offered
            expect(result.current.flat().includes(CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID)).toBe(shouldShowWorkspace);
        });

        it('hides the workspace filter when the only policy is personal', async () => {
            // Given a personal policy that cannot be selected in the workspace picker
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {type: CONST.POLICY.TYPE.PERSONAL, role: CONST.POLICY.ROLE.ADMIN}));
            await waitForBatchedUpdates();

            // When expense filters are built
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            await waitForBatchedUpdates();

            // Then having a policy does not expose a workspace filter with no eligible options
            expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
        });
    });

    describe('violation filter visibility', () => {
        it('shows the violation filter for an accessible group workspace', async () => {
            // Given a group workspace where expenses can have violations even with Rules off
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {areRulesEnabled: false}));
            await waitForBatchedUpdates();

            // When the advanced filters are built for expenses
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            await waitForBatchedUpdates();

            // Then the violation row is offered because violations do not require Rules to be enabled
            expect(result.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE);
            expect(result.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION);
        });

        it('hides the violation filter when the user only has a personal workspace', async () => {
            // Given only a personal workspace, which does not support violation search
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {type: CONST.POLICY.TYPE.PERSONAL}));
            await waitForBatchedUpdates();

            // When the advanced filters are built for expenses
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            await waitForBatchedUpdates();

            // Then other expense filters remain available without exposing violation search
            expect(result.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE);
            expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION);
        });
    });

    describe('category filter visibility', () => {
        it('hides category filter when the user has no workspaces', async () => {
            // Given an account with no policies in Onyx
            await waitForBatchedUpdates();

            // When the advanced expense filters are built
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});
            await waitForBatchedUpdates();

            // Then Category is not offered without a workspace
            expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
        });

        it.each<{name: string; overrides: Partial<Policy>}>([
            {name: 'personal', overrides: {type: CONST.POLICY.TYPE.PERSONAL}},
            {name: 'pending join', overrides: {isJoinRequestPending: true}},
            {name: 'pending delete', overrides: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        ])('hides category filter when the only workspace is $name', async ({overrides}) => {
            // Given an account whose only policy is not an accessible group workspace
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, overrides));
            await waitForBatchedUpdates();

            // When the advanced expense filters are built after the policy has loaded
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});
            await waitForBatchedUpdates();

            // Then the inaccessible workspace does not expose Category
            expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
        });

        it.each<{name: string; overrides: Partial<Policy>}>([
            {name: 'enabled categories without a loaded catalog', overrides: {areCategoriesEnabled: true}},
            {name: 'an archived workspace', overrides: {archivedDate: '2026-01-01'}},
            {name: 'a Submit workspace', overrides: {type: CONST.POLICY.TYPE.SUBMIT}},
        ])('shows category filter for $name', async ({overrides}) => {
            // Given a group workspace, even if its categories are unavailable or historical
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, overrides));
            await waitForBatchedUpdates();

            // When the advanced expense filters are built
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});
            await waitForBatchedUpdates();

            // Then Category remains available, including the No category option
            expect(result.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
        });

        it('shows category filter when no categories are configured', async () => {
            const policy = buildPolicy(1, {areCategoriesEnabled: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
            });
        });
    });

    describe('tag filter visibility', () => {
        it('hides tag filter when no policies have tags enabled', async () => {
            const policy = buildPolicy(1, {areTagsEnabled: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
            });
        });

        it('shows tag filter when tags are enabled and tags exist', async () => {
            const policy = buildPolicy(1, {areTagsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}1`, buildTagList('Engineering'));

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
            });
        });

        it('shows tag filter when tags are enabled but no tags exist', async () => {
            const policy = buildPolicy(1, {areTagsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
            });
        });

        it('shows tag filter when a selected policy has tags enabled but no tags exist', async () => {
            const policy = buildPolicy(1, {areTagsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
            });
        });

        it('shows tag filter when a selected policy has actual tags', async () => {
            const policy = buildPolicy(1, {areTagsEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}1`, buildTagList('Engineering'));

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
            });
        });
    });

    describe('vendor filter visibility', () => {
        it('hides the vendor filter when no workspace has the vendor feature', async () => {
            // Given a workspace with no accounting connection
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {connections: undefined}));

            // When the advanced filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            // Then the vendor filter is hidden because no workspace has vendors to pick from, while other filters still show
            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR);
            });
        });

        it('shows the vendor filter when a workspace exports QBO card expenses as credit card transactions', async () => {
            // Given a workspace that exports QBO card expenses as credit card transactions, which is when expenses get a vendor
            const connections = createMock<Connections>({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    data: {vendors: []},
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {connections}));

            // When the advanced filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            // Then the vendor filter is shown so those expenses can be filtered by vendor
            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR);
            });
        });
    });

    describe('tax filter visibility', () => {
        it('hides tax filter when no policies have taxes enabled', async () => {
            const policy = buildPolicy(1, {tax: {trackingEnabled: false}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE);
            });
        });

        it('shows tax filter when taxes are enabled and tax rates exist', async () => {
            const policy = buildPolicy(1, {
                tax: {trackingEnabled: true},
                taxRates: {
                    name: 'Tax',
                    defaultExternalID: 'taxVat',
                    defaultValue: '10%',
                    foreignTaxDefault: 'taxVat',
                    taxes: {
                        taxVat: {name: 'VAT', value: '10%', code: 'VAT'},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE);
            });
        });

        it('hides tax filter when taxes are enabled but no tax rates exist', async () => {
            const policy = buildPolicy(1, {
                tax: {trackingEnabled: true},
                taxRates: {
                    name: 'Tax',
                    defaultExternalID: '',
                    defaultValue: '',
                    foreignTaxDefault: '',
                    taxes: {},
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE);
            });
        });
    });

    describe('attendee filter visibility', () => {
        it('hides attendee filter when no policies have attendee tracking enabled', async () => {
            const policy = buildPolicy(1, {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE);
            });
        });

        it('shows attendee filter when isAttendeeTrackingEnabled is absent (Classic backwards compat)', async () => {
            const policy = buildPolicy(1, {type: CONST.POLICY.TYPE.CORPORATE});
            // Ensure the property is truly absent, not just falsy
            delete (policy as Record<string, unknown>).isAttendeeTrackingEnabled;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE);
            });
        });

        it('shows attendee filter when attendee tracking is enabled', async () => {
            const policy = buildPolicy(1, {type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE);
            });
        });
    });

    describe('report field filter visibility', () => {
        it('hides report field filter when no policies have custom report fields', async () => {
            const policy = buildPolicy(1, {fieldList: {}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD);
            });
        });

        it('shows report field filter when policy has custom (non-formula) report fields', async () => {
            const policy = buildPolicy(1, {
                fieldList: {
                    textCustomField: {
                        name: 'Custom Field',
                        type: 'text',
                        defaultValue: '',
                        values: [],
                        disabledOptions: [],
                        fieldID: 'textCustomField',
                        orderWeight: 0,
                        deletable: true,
                        value: 'text',
                        target: 'expense',
                        externalIDs: [],
                        isTax: false,
                        keys: [],
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD);
            });
        });

        it('hides report field filter when the report title is the only report field', async () => {
            // Given a workspace whose only report field is the report title, which is stored as a formula field
            const policy = buildPolicy(1, {
                fieldList: {
                    [CONST.REPORT_FIELD_TITLE_FIELD_ID]: {
                        name: 'title',
                        type: CONST.POLICY.DEFAULT_FIELD_LIST_TYPE,
                        defaultValue: '',
                        values: [],
                        disabledOptions: [],
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        orderWeight: 0,
                        deletable: false,
                        value: 'formula',
                        target: 'expense',
                        externalIDs: [],
                        isTax: false,
                        keys: [],
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            // When the available filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            // Then the report field filter is hidden, since the title has its own filter
            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD);
            });
        });

        it('shows report field filter when the workspace has a formula field', async () => {
            // Given a workspace whose only report field is a formula field
            const policy = buildPolicy(1, {
                fieldList: {
                    tripDates: {
                        name: 'Trip dates',
                        type: CONST.POLICY.DEFAULT_FIELD_LIST_TYPE,
                        defaultValue: '',
                        values: [],
                        disabledOptions: [],
                        fieldID: 'field_id_TRIP_DATES',
                        orderWeight: 0,
                        deletable: false,
                        value: 'formula',
                        target: 'expense',
                        externalIDs: [],
                        isTax: false,
                        keys: [],
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);

            // When the available filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            // Then the report field filter is offered, since search can match the calculated value
            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD);
            });
        });
    });

    describe('bank account filter visibility', () => {
        it('hides bank account filter when no bank accounts exist', async () => {
            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('shows bank account filter for expense type when at least one settlement-eligible bank account exists', async () => {
            const bankAccountID = 42;
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                [bankAccountID]: {
                    accountData: {
                        bankAccountID,
                        accountNumber: '123456789012',
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                },
            });

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('hides bank account filter when only personal deposit accounts are present', async () => {
            const bankAccountID = 42;
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                [bankAccountID]: {
                    accountData: {
                        bankAccountID,
                        accountNumber: '123456789012',
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                },
            });

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('shows bank account filter when business accounts are LOCKED so historical expenses paid from a closed account stay searchable', async () => {
            const bankAccountID = 42;
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                [bankAccountID]: {
                    accountData: {
                        bankAccountID,
                        accountNumber: '123456789012',
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.LOCKED,
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                },
            });

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('hides bank account filter when the only business account is in a partial-setup state (SETUP / VERIFYING / PENDING) since it has paid no expenses', async () => {
            const bankAccountID = 42;
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                [bankAccountID]: {
                    accountData: {
                        bankAccountID,
                        accountNumber: '123456789012',
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.PENDING,
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                },
            });

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('does not include bank account filter for non-expense types even when settlement-eligible accounts exist', async () => {
            const bankAccountID = 42;
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                [bankAccountID]: {
                    accountData: {
                        bankAccountID,
                        accountNumber: '123456789012',
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                    },
                },
            });

            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.CHAT), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });
    });

    describe('bank account filter placement (#99090)', () => {
        const filterableBankAccountID = 42;
        const filterableBankAccountList = {
            [filterableBankAccountID]: {
                accountData: {
                    bankAccountID: filterableBankAccountID,
                    accountNumber: '123456789012',
                    type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                    state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    additionalData: {bankName: CONST.BANK_NAMES.CHASE},
                },
            },
        };

        function getWithdrawalSection(sections: string[][]) {
            return sections.find((section) => section.includes(CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID));
        }

        it('lists the bank account filter in the expense withdrawal section so it sits with the Bank Reconciliation filters', async () => {
            // Given a user with a filterable business bank account (a VBA that could have paid reimbursements)
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, filterableBankAccountList);

            // When the advanced filters are built for the expense type, which Bank Reconciliation uses
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});

            // Then the bank account filter is in the withdrawal section, next to Withdrawal ID / type / status,
            // and it is listed exactly once so the filter list never renders two Bank account rows
            await waitFor(() => {
                expect(getWithdrawalSection(result.current)).toEqual([
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS,
                ]);
                const occurrences = result.current.flat().filter((key) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
                expect(occurrences).toHaveLength(1);
            });
        });

        it('no longer lists the bank account filter among the expense attributes', async () => {
            // Given a user with a filterable business bank account
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, filterableBankAccountList);

            // When the advanced filters are built for the expense type
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});

            // Then no section other than the withdrawal one carries the bank account row anymore
            await waitFor(() => {
                const otherSections = result.current.filter((section) => !section.includes(CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID));
                expect(otherSections.length).toBeGreaterThan(0);
                expect(otherSections.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
            });
        });

        it('keeps the other withdrawal filters when there is no filterable bank account', async () => {
            // Given a user without any filterable business bank account (Onyx is cleared before each test)

            // When the advanced filters are built for the expense type
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});

            // Then the withdrawal section still offers Withdrawal ID / type / status / withdrawn, without a dead Bank account row
            await waitFor(() => {
                expect(getWithdrawalSection(result.current)).toEqual([
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS,
                ]);
            });
        });

        it.each([CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE, CONST.SEARCH.DATA_TYPES.TRIP])(
            'does not add the bank account filter to the %s withdrawal section, which Search does not accept bankAccount for',
            async (type) => {
                // Given a user with a filterable business bank account
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, filterableBankAccountList);

                // When the advanced filters are built for a type other than expense
                const {result} = renderHook(() => useAdvancedSearchFilters(type), {wrapper});

                // Then its withdrawal section is left as it was and the bank account filter is offered nowhere in the list
                await waitFor(() => {
                    expect(getWithdrawalSection(result.current)).toBeDefined();
                    expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT);
                });
            },
        );
    });

    describe('cross-feature interaction', () => {
        it('shows multiple filters when multiple features are enabled', async () => {
            const policy = buildPolicy(1, {
                type: CONST.POLICY.TYPE.CORPORATE,
                areTagsEnabled: true,
                isAttendeeTrackingEnabled: true,
                tax: {trackingEnabled: true},
                taxRates: {
                    name: 'Tax',
                    defaultExternalID: 'taxVat',
                    defaultValue: '10%',
                    foreignTaxDefault: 'taxVat',
                    taxes: {
                        taxVat: {name: 'VAT', value: '10%', code: 'VAT'},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}1`, buildTagList('Engineering'));

            const {result} = renderHook(() => useAdvancedSearchFilters(undefined), {wrapper});

            await waitFor(() => {
                const allKeys = result.current.flat();
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY);
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG);
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE);
                expect(allKeys).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE);
            });
        });
    });

    describe('approver filter visibility', () => {
        it('offers Approver on expenses but not on reports', async () => {
            // Given the backend only translates the approver filter for expense searches, so a report search with it fails
            // When the expense and report filters are listed
            const {result: expenseResult} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            const {result: reportResult} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT), {wrapper});

            // Then only the expense filters offer Approver
            await waitFor(() => {
                expect(expenseResult.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER);
                expect(reportResult.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER);
            });
        });
    });

    describe('section order', () => {
        it('shows invoice filters for bills', async () => {
            // Given bills use the invoice filter set
            const {result: invoiceFilters} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.INVOICE), {wrapper});
            const {result: billFilters} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.BILL), {wrapper});

            // When the invoice and bill filters are listed
            // Then bills show the same filters as invoices
            await waitFor(() => {
                expect(billFilters.current).toEqual(invoiceFilters.current);
            });
        });

        it('groups expense filters into sections and keeps Keyword with the core filters', async () => {
            // Given no cards, so the card transactions section has nothing to show
            // When the expense filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});

            // Then Keyword closes the core section, travel filters get their own section, the empty card section is dropped instead of leaving a stray divider, and report actions keep their order
            await waitFor(() => {
                expect(result.current.at(0)?.at(-1)).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD);
                expect(result.current).toHaveLength(7);
                expect(result.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED);
                expect(result.current.at(2)).toEqual([CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE, CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM]);
                expect(result.current.at(4)).toEqual([
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY,
                ]);
            });
        });

        it('lists Approval change on reports between Approved and Paid, and not on expenses', async () => {
            // Given the backend only works out a report's approval changes for expense report searches
            // When the expense and report filters are listed
            const {result: expenseResult} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE), {wrapper});
            const {result: reportResult} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT), {wrapper});

            // Then the report filters offer Approval change in the approval section right before Paid, as in the mockup
            await waitFor(() => {
                expect(expenseResult.current.flat()).not.toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE);
                expect(reportResult.current.at(3)).toEqual([
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS,
                ]);
            });
        });

        it('leads the invoice details with the amounts and gives report ID its own section', async () => {
            // Given no cards, so the invoice card transactions section has nothing to show
            // When the invoice filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.INVOICE), {wrapper});

            // Then Total and Amount lead the details section, and Report ID sits alone right after it
            await waitFor(() => {
                expect(result.current.at(1)?.slice(0, 2)).toEqual([CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL, CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT]);
                expect(result.current.at(2)).toEqual([CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID]);
            });
        });
    });

    describe('trip filters', () => {
        beforeEach(async () => {
            // Two workspaces so the Workspace filter shows
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, buildPolicy(1, {role: CONST.POLICY.ROLE.ADMIN}));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}2`, buildPolicy(2, {role: CONST.POLICY.ROLE.ADMIN}));
        });

        afterEach(() => {
            mockUseShouldReturnTripRooms.mockReset();
            mockUseShouldReturnTripRooms.mockReturnValue(false);
        });

        it('only offers Status, Date, Workspace and From for trip rooms', async () => {
            // Given a trip search with the TravelApproval beta, which returns trip rooms
            mockUseShouldReturnTripRooms.mockReturnValue(true);

            // When the filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.TRIP), {wrapper});

            // Then only the filters a trip row has are offered, next to the type
            await waitFor(() => {
                expect(result.current.flat()).toEqual([
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                    CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                ]);
            });
        });

        it('keeps the expense filters for a trip search without the beta', async () => {
            // Given a trip search without the TravelApproval beta, which is still an expense search
            mockUseShouldReturnTripRooms.mockReturnValue(false);

            // When the filters are listed
            const {result} = renderHook(() => useAdvancedSearchFilters(CONST.SEARCH.DATA_TYPES.TRIP), {wrapper});

            // Then the expense filters like Merchant stay
            await waitFor(() => {
                expect(result.current.flat()).toContain(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
            });
        });
    });
});
