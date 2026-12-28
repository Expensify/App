import getWorkspaceMenuItems from '@pages/workspace/getWorkspaceMenuItems';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type IconAsset from '@src/types/utils/IconAsset';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import createUKFuelRateTaxPolicy from '../utils/createUKFuelRateTaxPolicy';

const currentUserLogin = 'member@example.com';
const mockIcon: IconAsset = () => null;
const icons = {
    Building: mockIcon,
    Users: mockIcon,
    Hashtag: mockIcon,
    Document: mockIcon,
    Connect: mockIcon,
    Briefcase: mockIcon,
    Folder: mockIcon,
    Tag: mockIcon,
    Coins: mockIcon,
    Workflows: mockIcon,
    Feed: mockIcon,
    Car: mockIcon,
    LuggageWithLines: mockIcon,
    ExpensifyCard: mockIcon,
    CreditCard: mockIcon,
    CalendarSolid: mockIcon,
    Clock: mockIcon,
    InvoiceGeneric: mockIcon,
    Gear: mockIcon,
    Bolt: mockIcon,
    Bot: mockIcon,
};

function buildPolicy(role: Policy['role']): Policy {
    return createMock<Policy>({
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Workspace'),
        role,
        employeeList: {
            [currentUserLogin]: {role},
        },
        pendingAction: undefined,
        errorFields: {},
    });
}

describe('getWorkspaceMenuItems', () => {
    describe('report and invoice field indicators', () => {
        it.each([undefined, CONST.REPORT_FIELD_TARGETS.EXPENSE, CONST.REPORT_FIELD_TARGETS.INVOICE])('marks the matching menu for a field-save error: %s', (target) => {
            // Given a field-local failure and both workspace menus
            const policy = createMock<Policy>({
                ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
                areInvoicesEnabled: true,
                fieldList: {test: {target, errors: {save: 'Field save failed'}}},
            });

            // When the menu is built
            const items = getWorkspaceMenuItems({policy, policyID: policy.id, currentUserLogin, icons, convertToDisplayString: () => ''});
            const reports = items.find((item) => item.screenName === SCREENS.WORKSPACE.REPORTS);
            const invoices = items.find((item) => item.screenName === SCREENS.WORKSPACE.INVOICES);

            // Then fields with no target belong to Reports, while invoice failures only mark Invoices
            expect(reports).toBeDefined();
            expect(invoices).toBeDefined();
            expect(reports?.brickRoadIndicator).toBe(target === CONST.REPORT_FIELD_TARGETS.INVOICE ? undefined : CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
            expect(invoices?.brickRoadIndicator).toBe(target === CONST.REPORT_FIELD_TARGETS.INVOICE ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined);
        });

        it.each([undefined, null, {}])('ignores error-free pending fields: %s', (errors) => {
            // Given offline additions that have not failed or whose errors were dismissed
            const policy = createMock<Policy>({
                ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
                areInvoicesEnabled: true,
                fieldList: {
                    expense: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors},
                    invoice: {target: CONST.REPORT_FIELD_TARGETS.INVOICE, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors},
                },
            });

            // When both menu indicators are checked
            const items = getWorkspaceMenuItems({policy, policyID: policy.id, currentUserLogin, icons, convertToDisplayString: () => ''});
            const fieldMenus = items.filter((item) => item.screenName === SCREENS.WORKSPACE.REPORTS || item.screenName === SCREENS.WORKSPACE.INVOICES);

            // Then pending creation alone shows no red dot
            expect(fieldMenus).toHaveLength(2);
            expect(fieldMenus.map((item) => item.brickRoadIndicator)).toEqual([undefined, undefined]);
        });

        it.each([false, true])('includes shared delete errors without mistaking title errors for deletions: %s', (hasDeleteError) => {
            // Given a reserved title-setting error and optionally an unscoped delete failure
            const deleteErrorKey = '123';
            const policy = createMock<Policy>({
                ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
                areInvoicesEnabled: true,
                fieldList: {},
                errorFields: {
                    fieldList: {
                        [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: 'Title setting failed',
                        ...(hasDeleteError ? {[deleteErrorKey]: 'Delete failed'} : {}),
                    },
                },
            });

            // When the menu reads the shared bucket, which carries no field target
            const items = getWorkspaceMenuItems({policy, policyID: policy.id, currentUserLogin, icons, convertToDisplayString: () => ''});
            const fieldMenus = items.filter((item) => item.screenName === SCREENS.WORKSPACE.REPORTS || item.screenName === SCREENS.WORKSPACE.INVOICES);

            // Then an unscoped deletion failure marks both visible destinations
            expect(fieldMenus).toHaveLength(2);
            const expectedIndicator = hasDeleteError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined;
            expect(fieldMenus.map((item) => item.brickRoadIndicator)).toEqual([expectedIndicator, expectedIndicator]);
        });
    });

    it.each([false, true])('shows the distance VAT red dot unless dismissed: %s', (isDismissed) => {
        // Given a workspace with an invalid fuel-band tax mapping
        const policy = createUKFuelRateTaxPolicy();
        const attributes = policy.customUnits?.distance.attributes;
        if (!attributes) {
            throw new Error('Expected distance attributes');
        }
        attributes.isUKFuelRateTaxErrorDismissed = isDismissed;
        // When its workspace menu is built
        const items = getWorkspaceMenuItems({policy, policyID: policy.id, currentUserLogin, icons, convertToDisplayString: () => ''});
        // Then the distance menu leads to the warning only while it is not dismissed
        expect(items.find((item) => item.translationKey === 'workspace.common.distanceRates')?.brickRoadIndicator).toBe(isDismissed ? undefined : CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });
    it('does not build routes until a menu item is selected', () => {
        const getRouteSpy = jest.spyOn(ROUTES.WORKSPACE_OVERVIEW, 'getRoute');

        const items = getWorkspaceMenuItems({
            policy: undefined,
            policyID: undefined,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items).toHaveLength(3);
        expect(getRouteSpy).not.toHaveBeenCalled();

        items.at(0)?.getRoute();
        expect(getRouteSpy).toHaveBeenCalledTimes(1);
        getRouteSpy.mockRestore();
    });

    it('returns only the always-visible rows for a member without protected feature access', () => {
        const policy = buildPolicy(CONST.POLICY.ROLE.USER);

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.map((item) => item.translationKey)).toEqual(['workspace.common.profile', 'workspace.common.members', 'agentsPage.title', 'workspace.common.rooms']);
        expect(items.map((item) => item.getRoute())).toEqual([
            ROUTES.WORKSPACE_OVERVIEW.getRoute(policy.id),
            ROUTES.WORKSPACE_MEMBERS.getRoute(policy.id),
            ROUTES.WORKSPACE_AGENTS.getRoute(policy.id),
            ROUTES.WORKSPACE_ROOMS.getRoute(policy.id),
        ]);
    });

    it('returns only the always-visible rows for a personal policy', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), type: CONST.POLICY.TYPE.PERSONAL});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.map((item) => item.translationKey)).toEqual(['workspace.common.profile', 'workspace.common.members', 'workspace.common.rooms']);
        // A personal policy has too few rows to group, so none of them carries a section title
        expect(items.map((item) => item.sectionTranslationKey)).toEqual([undefined, undefined, undefined]);
    });

    it('highlights the most recently enabled feature', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areCategoriesEnabled: true,
            pendingFields: {areCategoriesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            previousPendingFields: {},
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.categories')?.highlighted).toBe(true);
        expect(items.filter((item) => item.highlighted)).toHaveLength(1);
    });

    it('shows an error indicator when the employee list has errors', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            employeeList: {[currentUserLogin]: {role: CONST.POLICY.ROLE.ADMIN, errors: {error: 'Whoops'}}},
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.members')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('badges the Members row with "New roles" only while the new roles are promoted', () => {
        // Given an admin on a Control workspace
        const policy = buildPolicy(CONST.POLICY.ROLE.ADMIN);
        const buildItems = (shouldShowNewRolesBadge: boolean) =>
            getWorkspaceMenuItems({policy, policyID: policy.id, currentUserLogin, icons, shouldShowNewRolesBadge, convertToDisplayString: () => ''});

        // When the promotion is shown
        const promotedMembersItem = buildItems(true).find((item) => item.screenName === SCREENS.WORKSPACE.MEMBERS);
        // Then Members carries the green badge, so admins learn the roles exist where they assign them
        expect(promotedMembersItem?.badgeTranslationKey).toBe('workspace.common.newRoles');
        expect(promotedMembersItem?.isBadgeSuccess).toBe(true);

        // When the promotion is over or dismissed
        const membersItem = buildItems(false).find((item) => item.screenName === SCREENS.WORKSPACE.MEMBERS);
        // Then Members has no badge at all
        expect(membersItem?.badgeTranslationKey).toBeUndefined();
        expect(membersItem?.isBadgeSuccess).toBe(false);
    });

    it('shows an error indicator when general Workspace settings have errors', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), errorFields: {name: {error: 'Whoops'}}});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.profile')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an accounting sync error on Connections only when a sync is not in progress', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: true,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                    lastSync: {
                        errorDate: new Date().toISOString(),
                        errorMessage: 'Whoops',
                        isAuthenticationError: true,
                        isConnected: false,
                        isSuccessful: false,
                        source: 'NEWEXPENSIFY',
                        successfulDate: '',
                    },
                },
            },
        });
        const buildItems = (isConnectionInProgress: boolean) =>
            getWorkspaceMenuItems({
                policy,
                policyID: policy.id,
                currentUserLogin,
                icons,
                isConnectionInProgress,
                convertToDisplayString: () => '',
            });

        expect(buildItems(false).find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        expect(buildItems(true).find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBeUndefined();
    });

    it('shows an error indicator when company cards require attention', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areCompanyCardsEnabled: true});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            shouldShowRBR: true,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.companyCards')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an error indicator when categories have errors', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areCategoriesEnabled: true});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            policyCategories: {Food: {name: 'Food', enabled: true, errors: {error: 'Whoops'}}},
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.categories')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an error indicator when tax rates have errors', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            tax: {trackingEnabled: true},
            taxRates: {
                name: 'Tax',
                defaultExternalID: '',
                defaultValue: '',
                foreignTaxDefault: '',
                taxes: {TAX: {name: 'Tax', value: '10', errors: {error: 'Whoops'}}},
            },
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.taxes')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an error indicator when workflows have a reimburser error', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areWorkflowsEnabled: true, errorFields: {reimburser: {error: 'Whoops'}}});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.workflows')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an error indicator on workflows only when a workflow the user can fix has an approver who left the workspace', () => {
        // Given a workspace with workflows enabled
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areWorkflowsEnabled: true});
        const getWorkflowsIndicator = (hasApprovalWorkflowWithNonMemberApprover: boolean) =>
            getWorkspaceMenuItems({
                policy,
                policyID: policy.id,
                currentUserLogin,
                icons,
                hasApprovalWorkflowWithNonMemberApprover,
                convertToDisplayString: () => '',
            }).find((item) => item.translationKey === 'workspace.common.workflows')?.brickRoadIndicator;

        // When the menu is built with and without such a workflow
        // Then only the broken workflow puts an error on the Workflows row
        expect(getWorkflowsIndicator(true)).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        expect(getWorkflowsIndicator(false)).toBeUndefined();
    });

    it('shows an error indicator when a merchant rule failed to save', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areRulesEnabled: true});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            hasMerchantRuleErrors: true,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.rules')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows no error indicator when no merchant rule failed', () => {
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), areRulesEnabled: true});

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            hasMerchantRuleErrors: false,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.rules')?.brickRoadIndicator).toBeUndefined();
    });

    it('shows an information indicator on Connections when Merge HR setup is incomplete', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            isHREnabled: true,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                    config: {integration: 'workday'},
                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                },
            },
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.INFO);
    });

    it('shows an information indicator on Connections when the QBO refresh token is about to expire', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: true,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {credentials: {companyID: '12345', refreshTokenExpiresAt: Math.floor(Date.now() / 1000) + 3 * 86400}},
                    lastSync: {isSuccessful: true, isConnected: true, isAuthenticationError: false},
                },
            },
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.INFO);
    });

    it('keeps the error indicator on Connections when a sync error exists even if the QBO refresh token is about to expire', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: true,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {credentials: {companyID: '12345', refreshTokenExpiresAt: Math.floor(Date.now() / 1000) + 3 * 86400}},
                    lastSync: {isSuccessful: false, isConnected: false, isAuthenticationError: true, errorDate: new Date().toISOString(), errorMessage: 'Error'},
                },
            },
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows an error indicator on Connections when the Merge HR connection has an authentication error', () => {
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            isHREnabled: true,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                    config: {integration: 'workday'},
                    lastSync: {isAuthenticationError: true},
                },
            },
        });

        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows Categories near the top of a minimal Track workspace and leaves out the empty sections', () => {
        // Given an admin of a workspace created for tracking, where Categories is the only optional feature enabled
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), type: CONST.POLICY.TYPE.TEAM, areCategoriesEnabled: true});

        // When the Workspace menu is built
        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        // Then Categories sits in Organize right under Reports, Rooms and Agents stay visible, and no row belongs to Spend or Earn
        expect(items.map((item) => [item.translationKey, item.sectionTranslationKey])).toEqual([
            ['workspace.common.profile', undefined],
            ['common.reports', 'workspace.moreFeatures.organizeSection.title'],
            ['workspace.common.categories', 'workspace.moreFeatures.organizeSection.title'],
            ['workspace.common.connections', 'workspace.moreFeatures.organizeSection.title'],
            ['workspace.common.members', 'workspace.moreFeatures.manageSection.title'],
            ['agentsPage.title', 'workspace.moreFeatures.manageSection.title'],
            ['workspace.common.rooms', 'workspace.moreFeatures.manageSection.title'],
            ['workspace.common.moreFeatures', 'workspace.moreFeatures.configureSection.title'],
        ]);
    });

    it('groups the complete enabled Workspace menu into sections and preserves its presentation data', () => {
        // Given an admin of a workspace with every feature enabled
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: true,
            isHREnabled: true,
            isRecruitingEnabled: true,
            receiptPartners: {enabled: true},
            areCategoriesEnabled: true,
            areTagsEnabled: true,
            tax: {trackingEnabled: true},
            areWorkflowsEnabled: true,
            areRulesEnabled: true,
            areDistanceRatesEnabled: true,
            isTravelEnabled: true,
            areExpensifyCardsEnabled: true,
            areCompanyCardsEnabled: true,
            arePerDiemRatesEnabled: true,
            units: {time: {enabled: true}},
            areInvoicesEnabled: true,
            invoice: {bankAccount: {stripeConnectAccountBalance: 123}},
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                    config: {isConfigured: true},
                    data: {contacts: {vendor1: {id: 'vendor1', name: 'Acme', email: 'vendor@example.com'}}},
                },
            },
        });
        const convertToDisplayString = jest.fn(() => '$1.23');

        // When the Workspace menu is built
        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            isVendorMatchingBetaEnabled: true,
            convertToDisplayString,
        });

        // Then the rows follow the Overview, Organize, Manage, Spend, Earn and Configure grouping, keeping their routes and screens
        expect(items.map((item) => item.translationKey)).toEqual([
            'workspace.common.profile',
            'common.reports',
            'workspace.common.categories',
            'workspace.common.tags',
            'workspace.common.connections',
            'workspace.common.taxes',
            'workspace.common.vendors',
            'workspace.common.members',
            'workspace.common.workflows',
            'workspace.common.rules',
            'agentsPage.title',
            'workspace.common.rooms',
            'workspace.common.expensifyCard',
            'workspace.common.companyCards',
            'workspace.common.travel',
            'workspace.common.distanceRates',
            'common.perDiem',
            'iou.time',
            'workspace.common.invoices',
            'workspace.common.moreFeatures',
        ]);
        expect(items.map((item) => item.getRoute())).toEqual([
            ROUTES.WORKSPACE_OVERVIEW.getRoute(policy.id),
            ROUTES.WORKSPACE_REPORTS.getRoute(policy.id),
            ROUTES.WORKSPACE_CATEGORIES.getRoute(policy.id),
            ROUTES.WORKSPACE_TAGS.getRoute(policy.id),
            ROUTES.WORKSPACE_CONNECTIONS.getRoute(policy.id),
            ROUTES.WORKSPACE_TAXES.getRoute(policy.id),
            ROUTES.WORKSPACE_VENDORS.getRoute(policy.id),
            ROUTES.WORKSPACE_MEMBERS.getRoute(policy.id),
            ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy.id),
            ROUTES.WORKSPACE_RULES.getRoute(policy.id),
            ROUTES.WORKSPACE_AGENTS.getRoute(policy.id),
            ROUTES.WORKSPACE_ROOMS.getRoute(policy.id),
            ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policy.id),
            ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policy.id),
            ROUTES.WORKSPACE_TRAVEL.getRoute(policy.id),
            ROUTES.WORKSPACE_DISTANCE_RATES.getRoute(policy.id),
            ROUTES.WORKSPACE_PER_DIEM.getRoute(policy.id),
            ROUTES.WORKSPACE_TIME_TRACKING.getRoute(policy.id),
            ROUTES.WORKSPACE_INVOICES.getRoute(policy.id),
            ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policy.id),
        ]);
        expect(items.map((item) => item.screenName)).toEqual([
            SCREENS.WORKSPACE.PROFILE,
            SCREENS.WORKSPACE.REPORTS,
            SCREENS.WORKSPACE.CATEGORIES,
            SCREENS.WORKSPACE.TAGS,
            SCREENS.WORKSPACE.CONNECTIONS,
            SCREENS.WORKSPACE.TAXES,
            SCREENS.WORKSPACE.VENDORS,
            SCREENS.WORKSPACE.MEMBERS,
            SCREENS.WORKSPACE.WORKFLOWS,
            SCREENS.WORKSPACE.RULES,
            SCREENS.WORKSPACE.AGENTS,
            SCREENS.WORKSPACE.ROOMS,
            SCREENS.WORKSPACE.EXPENSIFY_CARD,
            SCREENS.WORKSPACE.COMPANY_CARDS,
            SCREENS.WORKSPACE.TRAVEL,
            SCREENS.WORKSPACE.DISTANCE_RATES,
            SCREENS.WORKSPACE.PER_DIEM,
            SCREENS.WORKSPACE.TIME_TRACKING,
            SCREENS.WORKSPACE.INVOICES,
            SCREENS.WORKSPACE.MORE_FEATURES,
        ]);
        expect(items.map((item) => item.sectionTranslationKey)).toEqual([
            undefined,
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.earnSection.title',
            'workspace.moreFeatures.configureSection.title',
        ]);
        expect(items.find((item) => item.translationKey === 'workspace.common.rules')?.icon).toBe(icons.Bolt);
        expect(items.find((item) => item.translationKey === 'workspace.common.invoices')?.badgeText).toBe('$1.23');
        expect(convertToDisplayString).toHaveBeenCalledWith(123, policy.outputCurrency);
    });
});

describe('getWorkspaceMenuItems Connections row', () => {
    it('replaces the separate integration rows with a single Connections row', () => {
        // Given an admin on a workspace with every integration feature turned on
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: true,
            isHREnabled: true,
            isRecruitingEnabled: true,
            receiptPartners: {enabled: true},
            isMCPEnabled: true,
        });

        // When the Workspace menu is built
        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        // Then the integrations are reached from one Connections row, which also owns the old pages' screens so their links stay in the menu
        const connectionsItem = items.find((item) => item.translationKey === 'workspace.common.connections');
        expect(connectionsItem?.getRoute()).toBe(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policy.id));
        expect(connectionsItem?.aliasScreenNames).toEqual([
            SCREENS.WORKSPACE.ACCOUNTING.ROOT,
            SCREENS.WORKSPACE.HR,
            SCREENS.WORKSPACE.RECRUITING,
            SCREENS.WORKSPACE.RECEIPT_PARTNERS,
            SCREENS.WORKSPACE.MCP,
        ]);
        const translationKeys = items.map((item) => item.translationKey);
        for (const replacedKey of [
            'workspace.common.accounting',
            'workspace.common.hr',
            'workspace.common.recruiting',
            'workspace.common.receiptPartners',
            'workspace.common.mcp',
        ] as const) {
            expect(translationKeys).not.toContain(replacedKey);
        }
    });

    it('shows the Connections row even when no integration feature is enabled', () => {
        // Given an admin on a workspace that has none of the integration features turned on
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
            areConnectionsEnabled: false,
            isHREnabled: false,
            isRecruitingEnabled: false,
            receiptPartners: {enabled: false},
        });

        // When the Workspace menu is built
        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            convertToDisplayString: () => '',
        });

        // Then the row is still there, because connecting an integration turns its feature on
        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.screenName).toBe(SCREENS.WORKSPACE.CONNECTIONS);
    });

    it("surfaces each replaced row's indicator on the Connections row", () => {
        // Given a workspace whose receipt partner credentials need attention
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), receiptPartners: {enabled: true}});

        // When the Workspace menu is built
        const items = getWorkspaceMenuItems({
            policy,
            policyID: policy.id,
            currentUserLogin,
            icons,
            shouldShowEnterCredentialsError: true,
            convertToDisplayString: () => '',
        });

        // Then the error shows on Connections, since the Receipt partners row it used to show on is gone
        expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it.each([CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED, CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED])(
        'shows an error indicator on Connections when turning on %s failed',
        (featureName) => {
            // Given connecting an integration failed to turn its feature on
            const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.ROLE.ADMIN), errorFields: {[featureName]: {error: 'Whoops'}}});

            // When the Workspace menu is built
            const items = getWorkspaceMenuItems({
                policy,
                policyID: policy.id,
                currentUserLogin,
                icons,
                convertToDisplayString: () => '',
            });

            // Then Connections points the admin to the page where the error can be read and dismissed
            expect(items.find((item) => item.translationKey === 'workspace.common.connections')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        },
    );
});
