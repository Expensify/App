import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import DropdownField from '@components/DropdownField';
import HeaderTitle from '@components/Header/primitives/HeaderTitle';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import SelectionList from '@components/SelectionList';
import type {SelectionListProps} from '@components/SelectionList/types';
import ValuePickerPopover from '@components/ValuePicker/ValuePickerPopover';
import type {ValuePickerPopoverProps} from '@components/ValuePicker/ValuePickerPopover';
import type {ListItemType as WorkspaceMemberRoleListItem} from '@components/WorkspaceMemberRoleList';

import * as useConfirmModalModule from '@hooks/useConfirmModal';
import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useNetwork from '@hooks/useNetwork';
import * as usePreferredPolicyModule from '@hooks/usePreferredPolicy';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import * as Link from '@libs/actions/Link';
import * as Modal from '@libs/actions/Modal';
import * as DistanceRateActions from '@libs/actions/Policy/DistanceRate';
import * as MemberActions from '@libs/actions/Policy/Member';
import * as PolicyActions from '@libs/actions/Policy/Policy';
import * as TravelActions from '@libs/actions/Policy/Travel';
import {READ_COMMANDS} from '@libs/API/types';
import * as CardUtils from '@libs/CardUtils';
import {formatPhoneNumber} from '@libs/LocalePhoneNumber';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {generateAccountID} from '@libs/UserUtils';
import {INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import MemberLocalTimePill from '@pages/workspace/members/memberDetails/MemberLocalTimePill';
import WorkspaceMemberDetailsPage from '@pages/workspace/members/WorkspaceMemberDetailsPage';

import * as PersonalDetailsActions from '@userActions/PersonalDetails';
import * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Card, FundList, Policy} from '@src/types/onyx';
import type {CompanyAddress, OfficeLocation} from '@src/types/onyx/Policy';
import KeyboardUtils from '@src/utils/keyboard';

import type {ComponentProps, ReactElement, ReactNode} from 'react';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React, {isValidElement} from 'react';
import {Keyboard} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

const hasPendingOpacity = (style: unknown): boolean => {
    const entries: unknown[] = Array.isArray(style) ? style : [style];
    return entries.some((entry) => {
        if (!entry || typeof entry !== 'object' || !('opacity' in entry)) {
            return false;
        }
        const {opacity} = entry;
        return opacity === 0.5;
    });
};

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const renderPage = (initialParams: SettingsNavigatorParamList[typeof SCREENS.WORKSPACE.MEMBER_DETAILS]) => {
    return render(
        <ComposeProviders
            components={[
                OnyxListItemProvider,
                LocaleContextProvider,
                CurrencyListContextProvider,
                HTMLEngineProvider,
                CurrentReportIDContextProvider,
                ModalProvider,
                PersonalDetailsByLoginProvider,
                CurrentUserPersonalDetailsProvider,
            ]}
        >
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.MEMBER_DETAILS}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.MEMBER_DETAILS}
                            component={WorkspaceMemberDetailsPage}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

// Message, chat history and the leave, remove and transfer actions live in the header's More menu
const openMoreMenu = async () => {
    fireEvent.press(await screen.findByText(TestHelper.translateLocal('common.more')));
    await waitForBatchedUpdatesWithAct();
};

const hasRenderDropdown = (props: unknown): props is Pick<ComponentProps<typeof DropdownField>, 'renderDropdown'> =>
    typeof props === 'object' && props !== null && 'renderDropdown' in props && typeof props.renderDropdown === 'function';

const isValuePickerPopover = (node: ReactNode): node is ReactElement<ValuePickerPopoverProps> => isValidElement(node) && node.type === ValuePickerPopover;

const isRoleSelectionList = (node: unknown): node is ReactElement<SelectionListProps<WorkspaceMemberRoleListItem>> => isValidElement(node) && node.type === SelectionList;

const pressMoreMenuItem = async (text: string) => {
    // The menu runs the picked action once it has closed, so the close is stubbed to call back right away
    jest.spyOn(Modal, 'close').mockImplementation((callback) => {
        callback?.();
    });
    const option = await screen.findByText(text);
    fireEvent.press(option, {nativeEvent: {}, type: 'press', target: option, currentTarget: option});
    await waitForBatchedUpdatesWithAct();
};

describe('WorkspaceMemberDetailsPage', () => {
    const ownerAccountID = 1;
    const ownerEmail = 'owner@example.com';
    const selfAccountID = 1206;
    const selfEmail = 'self@example.com';
    const invitedAccountID = 5555;
    const invitedEmail = 'newmember@example.com';
    const phoneAccountID = 6666;
    const phoneNumber = '+15005550006';
    const phoneLogin = `${phoneNumber}${CONST.SMS.DOMAIN}`;
    const primaryAccountID = 7777;
    const primaryEmail = 'primary@example.com';
    const secondaryEmail = 'secondary@example.com';
    const adminPayerAccountID = 8888;
    const adminPayerEmail = 'adminpayer@example.com';

    const policy = {
        ...LHNTestUtils.getFakePolicy(),
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ownerEmail,
        ownerAccountID,
        type: CONST.POLICY.TYPE.CORPORATE,
        primaryLoginsInvited: {
            [secondaryEmail]: primaryEmail,
        },
        employeeList: {
            [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
            [selfEmail]: {email: selfEmail, role: CONST.POLICY.ROLE.ADMIN},
            [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER},
            [phoneLogin]: {email: phoneLogin, role: CONST.POLICY.ROLE.USER},
            [primaryEmail]: {email: primaryEmail, role: CONST.POLICY.ROLE.USER},
            [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN},
        },
    };

    // OfflineWithFeedback dims a wrapper around its children rather than the child itself, so the assertion has to
    // walk up from the row to find it.
    const isDimmedByAnAncestor = (node: ReturnType<typeof screen.getByTestId>) => {
        let current: ReturnType<typeof screen.getByTestId> | null = node;
        while (current) {
            if (hasPendingOpacity(current.props?.style)) {
                return true;
            }
            current = current.parent;
        }
        return false;
    };

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        await TestHelper.signInWithTestUser(selfAccountID, selfEmail, undefined, 'Self');
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ownerAccountID]: TestHelper.buildPersonalDetails(ownerEmail, ownerAccountID, 'Owner'),
                [selfAccountID]: TestHelper.buildPersonalDetails(selfEmail, selfAccountID, 'Self'),
                [invitedAccountID]: TestHelper.buildPersonalDetails(invitedEmail, invitedAccountID, 'Invited'),
                [phoneAccountID]: TestHelper.buildPersonalDetails(phoneLogin, phoneAccountID, 'Phone'),
                [primaryAccountID]: TestHelper.buildPersonalDetails(primaryEmail, primaryAccountID, 'Primary'),
                [adminPayerAccountID]: TestHelper.buildPersonalDetails(adminPayerEmail, adminPayerAccountID, 'AdminPayer'),
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        });
        const responsiveLayout: ResponsiveLayoutResult = {
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isInLandscapeMode: false,
        };
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(responsiveLayout);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it.each([false, true])('keeps an assigned card limit of zero and disables navigation only when deleted: %s', async (isDeleted) => {
        // Given an assigned Expensify card with an explicit zero limit, optionally pending deletion
        jest.mocked(useNetwork).mockReturnValue({isOffline: isDeleted});
        const card = createMock<Card>({
            cardID: 123,
            accountID: invitedAccountID,
            bank: CONST.EXPENSIFY_CARD.BANK,
            lastFourPAN: '1234',
            nameValuePairs: {cardTitle: 'Travel card', unapprovedExpenseLimit: 0},
            pendingAction: isDeleted ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        });
        jest.spyOn(CardUtils, 'getAllCardsForWorkspace').mockReturnValue({[card.cardID]: card});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // When the assigned member's details render and their card row is pressed
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const row = await screen.findByTestId('card-123');
        expect(within(row).getByText('Travel card')).toBeOnTheScreen();
        expect(within(row).getByText('1234')).toBeOnTheScreen();
        expect(within(row).getByText('$0.00')).toBeOnTheScreen();
        const root = screen.UNSAFE_getAllByType(MenuItem.Root).find((item) => item.props.testID === 'card-123');
        expect(root?.props.forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        navigate.mockClear();
        fireEvent.press(row, {nativeEvent: {}, preventDefault: jest.fn()});

        // Then deleted cards cannot navigate and lose their chevron, while active cards open details
        expect(root?.props.isDisabled).toBe(isDeleted);
        expect(root?.findAll((node) => node.type === MenuItem.Chevron)).toHaveLength(isDeleted ? 0 : 1);
        if (isDeleted) {
            expect(root?.props.onPress).toBeUndefined();
            expect(navigate).not.toHaveBeenCalled();
        } else {
            expect(navigate).toHaveBeenCalledWith(expect.stringContaining(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DETAILS.getRoute('123')));
        }
        unmount();
    });

    describe('Leaving from self details', () => {
        const showConfirmModal = jest.fn();

        beforeEach(async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                    type: CONST.POLICY.TYPE.SUBMIT,
                    role: CONST.POLICY.ROLE.EDITOR,
                    employeeList: {[selfEmail]: {role: CONST.POLICY.ROLE.EDITOR}},
                });
            });
            showConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
            jest.spyOn(useConfirmModalModule, 'default').mockReturnValue(createMock<ReturnType<typeof useConfirmModalModule.default>>({showConfirmModal}));
            jest.spyOn(Modal, 'close').mockImplementation((callback) => {
                callback?.();
            });
            jest.spyOn(PolicyActions, 'leaveWorkspace').mockImplementation(() => {});
            jest.spyOn(MemberActions, 'removeMembers').mockImplementation(() => {});
            jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        });

        it.each([CONST.POLICY.ROLE.EDITOR, CONST.POLICY.ROLE.USER])('offers Leave instead of Remove on the signed-in nonowner’s details as %s', async (role) => {
            // Given the signed-in nonowner's own details, without requiring roster-management access
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {role, employeeList: {[selfEmail]: {role}}});
            });
            const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
            await waitForBatchedUpdatesWithAct();
            await openMoreMenu();
            expect(await screen.findByText(TestHelper.translateLocal('common.leaveWorkspace'))).not.toBeDisabled();
            expect(screen.queryByText(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'))).not.toBeOnTheScreen();

            // When the member presses Leave
            await pressMoreMenuItem(TestHelper.translateLocal('common.leaveWorkspace'));

            // Then the button uses the shared departure flow, never member removal
            expect(showConfirmModal).toHaveBeenCalledWith(expect.objectContaining({buttonVariant: CONST.BUTTON_VARIANT.DANGER}));
            expect(PolicyActions.leaveWorkspace).toHaveBeenCalledWith(selfAccountID, selfEmail, expect.objectContaining({id: policy.id}));
            expect(MemberActions.removeMembers).not.toHaveBeenCalled();
            unmount();
        });

        it('disables Leave on the restricted member’s own details', async () => {
            // Given the member's domain requires this workspace
            jest.spyOn(usePreferredPolicyModule, 'default').mockReturnValue(
                createMock<ReturnType<typeof usePreferredPolicyModule.default>>({
                    isRestrictedToPreferredPolicy: true,
                    preferredPolicyID: policy.id,
                }),
            );

            // When self details are opened
            const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
            await waitForBatchedUpdatesWithAct();
            await openMoreMenu();
            const leaveButton = screen.getByText(TestHelper.translateLocal('common.leaveWorkspace'));

            // Then Leave stays visible but disabled and cannot start the flow
            expect(leaveButton).toBeDisabled();
            fireEvent.press(leaveButton);
            expect(showConfirmModal).not.toHaveBeenCalled();
            expect(PolicyActions.leaveWorkspace).not.toHaveBeenCalled();
            unmount();
        });

        it('keeps other-member removal separate from leaving', async () => {
            // Given an admin inspecting another member
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    employeeList: {[selfEmail]: {role: CONST.POLICY.ROLE.ADMIN}},
                });
            });
            const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
            await waitForBatchedUpdatesWithAct();

            // When the admin removes that member
            await openMoreMenu();
            expect(screen.queryByText(TestHelper.translateLocal('common.leaveWorkspace'))).not.toBeOnTheScreen();
            await pressMoreMenuItem(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'));

            // Then the existing removal path is used, never workspace departure
            expect(MemberActions.removeMembers).toHaveBeenCalled();
            expect(PolicyActions.leaveWorkspace).not.toHaveBeenCalled();
            unmount();
        });

        it('does not allow a read-only member to open another member’s workspace details', async () => {
            // Given a member without roster-management access
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                    role: CONST.POLICY.ROLE.USER,
                    employeeList: {[selfEmail]: {role: CONST.POLICY.ROLE.USER}},
                });
            });

            // When another member's workspace details are opened directly
            const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
            await waitForBatchedUpdatesWithAct();

            // Then neither the details screen nor its departure or removal actions are accessible
            expect(screen.queryByTestId('WorkspaceMemberDetailsPage')).not.toBeOnTheScreen();
            expect(screen.queryByText(TestHelper.translateLocal('common.leaveWorkspace'))).not.toBeOnTheScreen();
            expect(screen.queryByText(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'))).not.toBeOnTheScreen();
            unmount();
        });
    });

    const setupWorkArrangement = async ({
        isOfficeWorkArrangement,
        memberArrangement,
        method,
        betaEnabled = true,
    }: {
        isOfficeWorkArrangement?: boolean;
        memberArrangement?: boolean;
        method: NonNullable<NonNullable<Policy['commuterExclusions']>['method']>;
        betaEnabled?: boolean;
    }) => {
        const typedPolicy = createMock<Policy>(policy);
        const employeeList = {
            ...typedPolicy.employeeList,
            [invitedEmail]: {...typedPolicy.employeeList?.[invitedEmail], ...(memberArrangement !== undefined ? {hasOfficeWorkArrangement: memberArrangement} : {})},
        };
        const workArrangementPolicy = createMock<Policy>({...typedPolicy, commuterExclusions: {method, isOfficeWorkArrangement}, employeeList});
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, betaEnabled ? [CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS] : []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, workArrangementPolicy);
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        return unmount;
    };

    it.each([true, false])('shows a tag visibility row per tag list only with the tag visibility beta: %s', async (betaEnabled) => {
        // Given a Control workspace with tags, which has one independent tag list
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, betaEnabled ? [CONST.BETAS.TAG_VISIBILITY] : []);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {areTagsEnabled: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, {
                Department: {name: 'Department', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
            });
        });

        // When the admin opens a member's details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the Department visibility row only shows when the beta is on
        if (betaEnabled) {
            expect(await screen.findByTestId('member-tag-visibility-menu-item-0')).toBeOnTheScreen();
        } else {
            expect(screen.queryByTestId('member-tag-visibility-menu-item-0')).not.toBeOnTheScreen();
        }
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the work arrangement item for home and office workspaces when the beta is enabled', async () => {
        // Given a home and office workspace and the work arrangement beta is enabled
        const unmount = await setupWorkArrangement({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE});

        // Then the member details include the work arrangement item
        expect(await screen.findByTestId('member-work-arrangement-menu-item')).toBeOnTheScreen();
        const workArrangementRoot = screen.UNSAFE_getAllByType(MenuItem.Root).find((root) => root.props.testID === 'member-work-arrangement-menu-item');
        expect(workArrangementRoot?.props.isDisabled).toBeFalsy();
        expect(workArrangementRoot?.props.onPress).toEqual(expect.any(Function));
        expect(workArrangementRoot?.findAll((node) => node.type === MenuItem.DownCaret)).toHaveLength(1);
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the work arrangement item for other commuter exclusion methods', async () => {
        // Given a workspace using a commuter exclusion method other than home and office
        const unmount = await setupWorkArrangement({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE});

        // Then the work arrangement item is hidden
        expect(screen.queryByTestId('member-work-arrangement-menu-item')).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the work arrangement item when the beta is disabled', async () => {
        // Given a home and office workspace but the work arrangement beta is disabled
        const unmount = await setupWorkArrangement({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, betaEnabled: false});

        // Then the work arrangement item is hidden
        expect(screen.queryByTestId('member-work-arrangement-menu-item')).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('uses the member override for the work arrangement title', async () => {
        // Given the member override is office-based while the workspace default is no regular workspace
        const unmount = await setupWorkArrangement({
            method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            isOfficeWorkArrangement: false,
            memberArrangement: true,
        });

        // Then the member override supplies the title
        const row = await screen.findByTestId('member-work-arrangement-menu-item');
        expect(within(row).getByText(TestHelper.translateLocal('workspace.people.officeBased'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('falls back to the workspace default when the member arrangement is unset', async () => {
        // Given the member override is unset and the workspace default is office-based
        const unmount = await setupWorkArrangement({
            method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            isOfficeWorkArrangement: true,
        });

        // Then the workspace default supplies the title
        const row = await screen.findByTestId('member-work-arrangement-menu-item');
        expect(within(row).getByText(TestHelper.translateLocal('workspace.people.officeBased'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('prefers a no regular workspace member override over an office-based workspace default', async () => {
        // Given the member override is no regular workspace while the workspace default is office-based
        const unmount = await setupWorkArrangement({
            method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            isOfficeWorkArrangement: true,
            memberArrangement: false,
        });

        // Then the member override still takes precedence
        const row = await screen.findByTestId('member-work-arrangement-menu-item');
        expect(within(row).getByText(TestHelper.translateLocal('workspace.people.noRegularWorkspace'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    const setupOfficeLocations = async ({
        memberOfficeID,
        hasOffices = true,
        hasCompanyAddress = true,
        betaEnabled = true,
    }: {
        memberOfficeID?: string;
        hasOffices?: boolean;
        hasCompanyAddress?: boolean;
        betaEnabled?: boolean;
    }) => {
        const typedPolicy = createMock<Policy>(policy);
        const employeeList = {
            ...typedPolicy.employeeList,
            [invitedEmail]: {...typedPolicy.employeeList?.[invitedEmail], officeID: memberOfficeID},
        };
        const officeLocations: Record<string, OfficeLocation> = {
            OFFICE1: {name: 'Headquarters', address: {addressStreet: '88 Kearny St', city: 'San Francisco', state: 'CA', zipCode: '94108', country: 'US'}, isDefault: true},
            OFFICE2: {name: 'New Jersey Office', address: {addressStreet: '900 Asbury Ave', city: 'Ocean City', state: 'NJ', zipCode: '08226', country: 'US'}},
        };
        const companyAddress: CompanyAddress = {addressStreet: '1 Market St', city: 'San Francisco', state: 'CA', zipCode: '94105', country: 'US'};
        const officeLocationsPolicy = createMock<Policy>({
            ...typedPolicy,
            address: hasCompanyAddress ? companyAddress : undefined,
            officeLocations: hasOffices ? officeLocations : undefined,
            employeeList,
        });
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, betaEnabled ? [CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS] : [CONST.BETAS.COMMUTER_EXCLUSIONS]);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, officeLocationsPolicy);
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        return unmount;
    };

    it.each([
        ['the office assigned to the member', 'OFFICE2', 'New Jersey Office', '900 Asbury Ave, Ocean City, NJ 08226'],
        ['the company address when the member is assigned to it', CONST.POLICY.COMPANY_ADDRESS_OFFICE_ID, 'Company address', '1 Market St, San Francisco, CA 94105'],
        ['the primary office when the member has no office', undefined, 'Headquarters', '88 Kearny St, San Francisco, CA 94108'],
    ])('shows %s as the office location', async (_description, memberOfficeID, name, address) => {
        // Given a workspace with offices and a member with the given office assignment
        const unmount = await setupOfficeLocations({memberOfficeID});

        // Then the office location item names that office and its address
        const row = await screen.findByTestId('member-office-location-menu-item');
        expect(within(row).getByText(TestHelper.translateLocal('workspace.people.officeLocationWithAddress', {name, address}))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the company address as the office location when the workspace has no other office', async () => {
        // Given a workspace whose only office is its company address
        const unmount = await setupOfficeLocations({hasOffices: false});

        // Then the office location item shows the company address, which counts as an office as it does on the workspace overview
        const row = await screen.findByTestId('member-office-location-menu-item');
        expect(
            within(row).getByText(TestHelper.translateLocal('workspace.people.officeLocationWithAddress', {name: 'Company address', address: '1 Market St, San Francisco, CA 94105'})),
        ).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the office location item when the workspace has neither an office nor a company address', async () => {
        // Given a workspace without any office to assign members to
        const unmount = await setupOfficeLocations({hasOffices: false, hasCompanyAddress: false});

        // Then the office location item is hidden
        expect(screen.queryByTestId('member-office-location-menu-item')).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the office location item without the commuter exclusions arrangements beta', async () => {
        // Given a workspace with offices and the commuter exclusions beta, but not the arrangements beta that office assignments belong to
        const unmount = await setupOfficeLocations({betaEnabled: false});

        // Then the office location item is hidden
        expect(screen.queryByTestId('member-office-location-menu-item')).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the member details when the route accountID matches their personal details entry', async () => {
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });
        expect(screen.getAllByText('Invited User').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('NotFoundPage')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep showing the member details when the route holds a stale optimistic accountID', async () => {
        // The route mimics a details page opened while the invite was in flight: its accountID is the
        // login-derived optimistic one, which no longer has a personal details entry after the swap.
        const staleOptimisticAccountID = generateAccountID(invitedEmail);
        const {unmount} = renderPage({policyID: policy.id, accountID: String(staleOptimisticAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });
        expect(screen.getAllByText('Invited User').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('NotFoundPage')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep showing the member details when the stale optimistic accountID was derived without the SMS domain', async () => {
        const staleOptimisticAccountID = generateAccountID(phoneNumber);
        const {unmount} = renderPage({policyID: policy.id, accountID: String(staleOptimisticAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });
        expect(screen.getAllByText('Phone User').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('NotFoundPage')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the phone number of a phone login member whose personal details are not cached', async () => {
        // Given a phone login member the workspace lists, without cached personal details
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[phoneAccountID]: null});
        });

        // When the admin opens their profile through the accountID generated from their login
        const {unmount} = renderPage({policyID: policy.id, accountID: String(generateAccountID(phoneLogin))});
        await waitForBatchedUpdatesWithAct();

        // Then the heading shows their formatted number, the same as the members list, instead of a blank line
        expect(await screen.findByText(formatPhoneNumber(phoneLogin))).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should resolve the primary member when the stale optimistic accountID was derived from an invited secondary login', async () => {
        // Inviting a secondary login lists the member under their primary login, so the stale route ID only
        // matches through the secondary-to-primary mapping the backend records.
        const staleOptimisticAccountID = generateAccountID(secondaryEmail);
        const {unmount} = renderPage({policyID: policy.id, accountID: String(staleOptimisticAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });
        expect(screen.getAllByText('Primary User').length).toBeGreaterThan(0);
        expect(screen.queryByTestId('NotFoundPage')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should reassign the submitters of a removed approver whose personal details are missing', async () => {
        // Given an approver with no personal details loaded, who a member submits to, opened through the route
        // accountID derived from their login
        const approverWithoutDetails = 'nodetails@example.com';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [approverWithoutDetails]: {email: approverWithoutDetails, role: CONST.POLICY.ROLE.USER},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: approverWithoutDetails},
                },
            });
        });

        // The admin confirms the removal prompt
        const showConfirmModal = jest.fn(() => Promise.resolve({action: ModalActions.CONFIRM}));
        jest.spyOn(useConfirmModalModule, 'default').mockReturnValue(createMock<ReturnType<typeof useConfirmModalModule.default>>({showConfirmModal}));
        const {unmount} = renderPage({policyID: policy.id, accountID: String(generateAccountID(approverWithoutDetails))});
        await waitForBatchedUpdatesWithAct();

        // When the admin removes that approver
        await openMoreMenu();
        await pressMoreMenuItem(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'));
        expect(showConfirmModal).toHaveBeenCalledTimes(1);

        // Then the member is shown submitting to the default approver, instead of being left submitting to someone
        // no longer on the workspace. The request carries the cleared `submitsTo` and the backend resolves it to the
        // same approver, so the optimistic copy states that resolved value rather than blanking the member's row.
        const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.submitsTo).toBe(ownerEmail);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the unable-to-remove modal when the member is a RuleBot enforcing agent rules', async () => {
        // The invited member acts as the workspace RuleBot with an active agent rule
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                ruleBotAccountID: invitedAccountID,
                rules: {
                    agentRules: {
                        rule1: {ruleID: 'rule1', prompt: 'Flag all weekend expenses', created: '2025-01-01 00:00:00'},
                    },
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });

        await openMoreMenu();
        await pressMoreMenuItem(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'));

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('workspace.rules.agentRules.unableToRemoveTitle'))).toBeOnTheScreen();
        });
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.removeMemberTitle'))).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not lock the Role field for a non-admin Authorized Payer so they can be promoted to Admin', async () => {
        // Make the invited member (a plain USER) the workspace Authorized Payer.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                reimburser: invitedEmail,
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });

        // The locked hint must NOT be shown — a non-admin payer can still be promoted to Admin.
        expect(screen.queryByText(/Role can/)).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not lock the Role field for an Authorized Payer who is already an Admin so they can be changed to Payments Admin', async () => {
        // Given a Control workspace whose admin payer can also hold the Payments Admin role.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                reimburser: adminPayerEmail,
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(adminPayerAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });

        // Then the payer can change roles without a lock hint.
        expect(screen.getByTestId('member-role-menu-item')).not.toBeDisabled();
        expect(screen.queryByText(/Role can/)).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should lock the Role field with a hint for an admin Authorized Payer on a Collect workspace', async () => {
        // Given a Collect workspace where Editor can pay but is not offered in the role picker.
        const openLinkSpy = jest.spyOn(Link, 'openLink').mockImplementation(() => {});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                type: CONST.POLICY.TYPE.TEAM,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                reimburser: adminPayerEmail,
            });
        });

        // When the payer's details are opened.
        const {unmount} = renderPage({policyID: policy.id, accountID: String(adminPayerAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });

        // Then the role cannot be changed and the hint links to payment workflows.
        const roleRoot = screen.UNSAFE_getAllByType(MenuItem.Root).find((node) => node.props.testID === 'member-role-menu-item');
        expect(roleRoot).toBeDefined();
        expect(roleRoot?.props.onPress).toBeUndefined();
        expect(roleRoot?.findAll((node) => node.type === MenuItem.Chevron)).toHaveLength(0);
        expect(screen.getByText(/Role can't be changed because this member is a/)).toBeOnTheScreen();
        fireEvent.press(screen.getByText('payer'), {preventDefault: jest.fn()});
        expect(openLinkSpy).toHaveBeenCalledWith(
            expect.stringContaining(ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy.id, CONST.TAB.WORKFLOWS.PAYMENTS)),
            expect.any(String),
            false,
            expect.anything(),
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the approver row with the first approver of the member approval workflow', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: adminPayerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        expect(within(approverItem).getByText('AdminPayer User')).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep the approver row tappable and empty for a member with no approver', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        expect(approverItem).not.toBeDisabled();
        expect(within(approverItem).queryByText('Owner User')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show a self-approving member as their own approver', async () => {
        // Given the owner submits to themselves, which is how the Workflows tab presents them too.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        expect(within(approverItem).getByText('Owner User')).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should open the workflow the member belongs to when they have an approver', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: adminPayerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, adminPayerEmail, undefined, invitedEmail));
        const draft = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(draft?.members.map((member) => member.email)).toEqual([invitedEmail]);
        expect(draft?.memberWorkflow?.isConfirmed).toBe(false);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('opens the detailed fork view for a member on a forked workflow and discards abandoned edits', async () => {
        // Given an enforced workflow with alternate onward approvers and an abandoned editor draft
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {...INITIAL_APPROVAL_WORKFLOW, memberEmail: ownerEmail});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: adminPayerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, forwardsTo: ownerEmail, approvalLimit: 50000, overLimitForwardsTo: selfEmail},
                    [selfEmail]: {email: selfEmail, role: CONST.POLICY.ROLE.ADMIN, forwardsTo: ''},
                },
            });
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toEqual(expect.objectContaining({memberEmail: ownerEmail}));

        // When the member's approver row is pressed
        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the branch details stay accessible instead of opening a flat member-scoped editor
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_FORK.getRoute(policy.id, adminPayerEmail));
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, adminPayerEmail, undefined, invitedEmail));
        expect(await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).toBeUndefined();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should open the workflow the member is actually on after a downgrade left them on an inert one', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given a workspace downgraded to basic mode, where the member still carries a `submitsTo` from the workflow
        // they used to be on. Basic mode runs the default workflow alone, so they submit to the default approver now.
        await act(async () => {
            // The enforced workflows only ever differ from the raw ones outside this beta, which reads the workflows
            // from rules instead of from `submitsTo`.
            await Onyx.set(ONYXKEYS.BETAS, []);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: adminPayerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        // Then the row names the default approver rather than the one on the workflow that no longer runs.
        expect(within(approverItem).getByText('Owner User')).toBeOnTheScreen();

        fireEvent.press(approverItem, {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the preview uses the enforced chain rather than the dormant employee routing.
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, ownerEmail, undefined, invitedEmail));
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.approvers.at(0)?.email).toBe(ownerEmail);
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, ownerEmail, invitedEmail));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should leave the approver row inert when a recruiting integration owns the workflows', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given a workspace whose ATS connection runs the approvals, which the editor refuses to open for manual edits.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {config: {approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC}},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        // Then the approver stays readable, but the row cannot be tapped into an editor that would only show Not Found.
        expect(within(approverItem).getByText('Owner User')).toBeOnTheScreen();

        fireEvent.press(approverItem, {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        expect(navigateSpy).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should hide the approver row when the workspace hides its Dynamic External Workflow people', async () => {
        // Given a Dynamic External Workflow set to hide people, which takes the approval configuration off screen.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                dynamicExternalWorkflowHidePeople: true,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the row goes with the rest of the configuration rather than showing an approver the workspace hides.
        expect(screen.queryByTestId('member-approver-menu-item')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should open the workflow a self-approving member heads rather than offer them a second one', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given the owner, who approves their own expenses and heads the workflow the rest of the workspace is on.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // The row names them as their own approver, so a blank create page would contradict the value it shows.
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, ownerEmail, undefined, ownerEmail));
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policy.id));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should start a workflow for a member who submits to nobody', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given a workspace where nobody submits to anyone, so this member has no workflow to open.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, invitedEmail, undefined, invitedEmail));

        // Then a member without an approver must still confirm a destination before saving.
        expect((await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW))?.isInitialFlow).toBe(false);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should open the editor for a member who heads a workflow covering only themselves', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given an invited member who submits to themselves and forwards to an admin, so they head a workflow that
        // governs nobody else. Editing it cannot reassign anyone's approver but their own.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: invitedEmail, forwardsTo: adminPayerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, invitedEmail, undefined, invitedEmail));
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policy.id));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should hide the approver row on a submit workspace, which presents approvals as off', async () => {
        // Given a submit workspace, which is created in advanced approval mode even though configuring approvals is
        // an upgrade away. The Workflows tab shows its approvals toggle off, so this row has nothing to show either.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId('member-approver-menu-item')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should send a collect workspace to the upgrade page rather than start a workflow it cannot run', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
            });
        });

        // Given a member who submits to nobody, so the row starts a workflow instead of opening one.
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Only Control runs the workflows this would create, so a Collect workspace is asked to upgrade first.
        expect(navigateSpy).toHaveBeenCalledWith(
            ROUTES.WORKSPACE_UPGRADE.getRoute(
                policy.id,
                CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias,
                ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, invitedEmail, undefined, invitedEmail),
            ),
        );
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policy.id));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should hide the approver row when approvals are turned off', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        });
        expect(screen.queryByTestId('member-approver-menu-item')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the not found page when the accountID matches no workspace member', async () => {
        const {unmount} = renderPage({policyID: policy.id, accountID: '999999'});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('NotFoundPage')).toBeOnTheScreen();
        });
        expect(screen.queryByTestId('WorkspaceMemberDetailsPage')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the bank name and last four of the member bank account when they are sent', async () => {
        // Given a workspace with payments on, where the admin gets the member's bank name and last four
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${policy.id}`, {
                [invitedAccountID]: {hasBankAccount: true, bankName: CONST.BANK_NAMES.CHASE, bankAccountLastFour: '1234'},
            });
        });

        // When the admin opens the member details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the bank account section shows the bank name and the last four
        expect(screen.getByText(TestHelper.translateLocal('common.bankAccount'))).toBeOnTheScreen();
        expect(screen.getByText(CONST.BANK_NAMES_USER_FRIENDLY[CONST.BANK_NAMES.CHASE])).toBeOnTheScreen();
        expect(screen.getByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.bankAccountEndingIn', {lastFour: '1234'}))).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows a generic bank account row when only whether the member has a bank account is sent', async () => {
        // Given a workspace with payments on, where the admin gets the member's bank account without its bank name and last four
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${policy.id}`, {[invitedAccountID]: {hasBankAccount: true, bankName: null, bankAccountLastFour: null}});
        });

        // When the admin opens the member details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the bank account section still shows, with the generic Bank account title in both the header and the row, and no last four
        expect(screen.getAllByText(TestHelper.translateLocal('common.bankAccount'))).toHaveLength(2);
        expect(screen.queryByText(/\d{4}$/)).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    const setMemberPersonalDetails = async (personalDetails: Record<string, unknown>) => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[invitedAccountID]: personalDetails});
        });
    };

    it('shows the member identity above the grouped fields, with the actions moved into the More menu', async () => {
        // Given a validated member with a timezone, so their local time can be shown
        await setMemberPersonalDetails({validated: true});

        // When the admin opens the member details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the header names the page, and the member's name, email and local time sit above the groups
        expect(screen.UNSAFE_getByType(HeaderTitle).props.title).toBe(TestHelper.translateLocal('common.member'));
        expect(screen.getByTestId('member-display-name')).toHaveTextContent('Invited User');
        expect(screen.getByText(invitedEmail)).toBeOnTheScreen();
        expect(screen.UNSAFE_getAllByType(MemberLocalTimePill)).toHaveLength(1);

        // And the role sits in the Member details group, which no longer shares the page with Email or Display name rows
        const labels = (
            await screen.findAllByText(new RegExp(`^(${TestHelper.translateLocal('workspace.people.memberDetailsPage.memberDetails')}|${TestHelper.translateLocal('common.role')})$`))
        ).map((label) => String(label.props.children));
        expect(labels).toEqual([TestHelper.translateLocal('workspace.people.memberDetailsPage.memberDetails'), TestHelper.translateLocal('common.role')]);
        expect(screen.queryByText(TestHelper.translateLocal('common.email'))).not.toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('displayNamePage.headerTitle'))).not.toBeOnTheScreen();

        // And chat history is only offered from the More menu
        expect(screen.queryByText(TestHelper.translateLocal('profilePage.seeChatHistory'))).not.toBeOnTheScreen();
        await openMoreMenu();
        expect(screen.getByText(TestHelper.translateLocal('profilePage.seeChatHistory'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('loads the public profile of the member so their local time is available', async () => {
        const openPublicProfilePageSpy = jest.spyOn(PersonalDetailsActions, 'openPublicProfilePage');

        // When the admin opens the member details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the public profile is requested, because the member profile request doesn't return the timezone or validated status
        expect(openPublicProfilePageSpy).toHaveBeenCalledWith(invitedAccountID);
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the local time of a custom agent', async () => {
        // Given a member who is a custom agent, even with a timezone and validated status
        await setMemberPersonalDetails({validated: true, isCustomAgent: true});

        // When the admin opens the member details
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the local time is hidden, because an agent has no local time, and the history entry uses the agent wording
        expect(screen.UNSAFE_queryAllByType(MemberLocalTimePill)).toHaveLength(0);
        await openMoreMenu();
        expect(await screen.findByText(TestHelper.translateLocal('profilePage.viewAgentHistory'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the name of a custom agent, which only has a display name', async () => {
        // Given a custom agent whose name is stored only as its display name
        await setMemberPersonalDetails({firstName: '', lastName: '', displayName: 'Sally Agent', isCustomAgent: true});

        // When the admin opens the agent's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the agent's name heads the profile, and the admin isn't asked to add a name
        expect(await screen.findByTestId('member-display-name')).toHaveTextContent('Sally Agent');
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.addAName'))).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('lets an admin open the display name editor only when the member has no name set', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given a member with no first or last name
        await setMemberPersonalDetails({firstName: '', lastName: '', displayName: invitedEmail});

        // When the admin opens the member details and presses the Add a name pill
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.addAName')), {nativeEvent: {}});

        // Then the display name editor opens on top of the member details
        await waitFor(() => {
            expect(navigateSpy).toHaveBeenCalledWith(expect.stringContaining(DYNAMIC_ROUTES.WORKSPACE_MEMBER_DISPLAY_NAME.path));
        });
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the display name as read-only once the member has a name', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // When the admin opens the details of a member whose name is already set and presses the name
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const displayNameHeading = await screen.findByTestId('member-display-name');
        fireEvent.press(displayNameHeading, {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the name is the heading but there is no way to edit it, because only an unset name can be set by an admin
        expect(displayNameHeading).toHaveTextContent('Invited User');
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.addAName'))).not.toBeOnTheScreen();
        expect(navigateSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('opens a DM with the member from the Message button', async () => {
        const navigateToAndOpenReportSpy = jest.spyOn(ReportActions, 'navigateToAndOpenReport').mockImplementation(() => {});

        // When the admin opens the member details and presses Message in the More menu
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        await openMoreMenu();
        await pressMoreMenuItem(TestHelper.translateLocal('common.message'));

        // Then the 1:1 chat with the member is opened, found or created by their login
        expect(navigateToAndOpenReportSpy).toHaveBeenCalledWith(expect.objectContaining({login: invitedEmail}));
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the Message button on the current user without a self DM', async () => {
        // When the admin opens their own member details and has no self DM yet
        const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the More menu has no Message item, because pressing it would optimistically create a self DM
        await openMoreMenu();
        expect(screen.getByText(TestHelper.translateLocal('profilePage.seeChatHistory'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('common.message'))).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('opens the self DM from the Message button on the current user', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const selfDMReportID = '9876';

        // Given the admin already has a self DM
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {reportID: selfDMReportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
        });

        // When they open their own member details and press Message in the More menu
        const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
        await waitForBatchedUpdatesWithAct();
        await openMoreMenu();
        await pressMoreMenuItem(TestHelper.translateLocal('common.message'));

        // Then the existing self DM opens, the same as from their Profile page
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(selfDMReportID));
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should dim the approver row while approvals are being turned back on offline', async () => {
        // Given approvals being re-enabled offline. That rewrites who everyone submits to, but it marks the policy
        // rather than the employees, so the row has no per-member field to read the change from.
        const mockedUseNetwork = jest.mocked(useNetwork);
        mockedUseNetwork.mockReturnValue({isOffline: true});

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                pendingFields: {approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
        });

        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        const approverItem = await screen.findByTestId('member-approver-menu-item');

        expect(isDimmedByAnAncestor(approverItem)).toBe(true);

        mockedUseNetwork.mockReturnValue({isOffline: false});

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should render the read-only role of the owner at full opacity and without a caret', async () => {
        // Given the workspace owner's role cannot be edited.
        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When the role row is displayed.
        const roleItem = await screen.findByTestId('member-role-menu-item');

        // Then omitting the press action prevents editing without disabled-row dimming.
        const roleRoot = screen.UNSAFE_getAllByType(MenuItem.Root).find((root) => root.props.testID === 'member-role-menu-item');
        expect(roleRoot).toBeDefined();
        expect(roleRoot?.props.onPress).toBeUndefined();
        expect(roleRoot?.props.isDisabled).toBeFalsy();
        expect(roleRoot?.findAll((node) => node.type === MenuItem.DownCaret)).toHaveLength(0);

        expect(roleItem).not.toHaveStyle({opacity: 0.5});
        expect(within(roleItem).queryByTestId('ArrowRight Icon')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('loads the profile of a member with known personal details', async () => {
        // Given a member whose personal details, and so their real accountID, are loaded
        // When the admin opens their profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then both profiles are requested once, with that accountID
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0, {policyID: policy.id, accountID: invitedAccountID});
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0, {accountID: invitedAccountID});

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('waits for an invite to finish before loading the invited member profile', async () => {
        // Given a member whose invite is still in flight, so the app only has the accountID it generated from their email
        const pendingEmail = 'pending@example.com';
        const pendingOptimisticAccountID = generateAccountID(pendingEmail);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [pendingOptimisticAccountID]: {...TestHelper.buildPersonalDetails(pendingEmail, pendingOptimisticAccountID, 'Pending'), isOptimisticPersonalDetail: true},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {[pendingEmail]: {email: pendingEmail, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
            });
        });

        // When the admin opens their profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(pendingOptimisticAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then nothing is requested yet, because the server would reject the generated accountID
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0);

        // When the invite succeeds and the member's real accountID arrives
        const pendingAccountID = 9999;
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [pendingOptimisticAccountID]: null,
                [pendingAccountID]: TestHelper.buildPersonalDetails(pendingEmail, pendingAccountID, 'Pending'),
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {employeeList: {[pendingEmail]: {pendingAction: null}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then both profiles are requested once, with the real accountID
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0, {policyID: policy.id, accountID: pendingAccountID});
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0, {accountID: pendingAccountID});

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not load the profile when the link holds the accountID generated from the member email', async () => {
        // Given a member with no personal details, so the page only has the accountID generated from their email
        const memberWithoutDetails = 'nodetails@example.com';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {[memberWithoutDetails]: {email: memberWithoutDetails, role: CONST.POLICY.ROLE.USER}},
            });
        });

        // When the admin opens their profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(generateAccountID(memberWithoutDetails))});
        await waitForBatchedUpdatesWithAct();

        // Then the page still shows, but nothing is requested, because the server would reject the generated accountID
        expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('loads the profiles of a real accountID from a link before its personal details are cached', async () => {
        // Given a member whose personal details aren't cached, opened from a link that holds their real accountID
        const uncachedEmail = 'uncached@example.com';
        const uncachedAccountID = 4242;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {[uncachedEmail]: {email: uncachedEmail, role: CONST.POLICY.ROLE.USER}},
            });
        });

        // When the admin opens the link
        const {unmount} = renderPage({policyID: policy.id, accountID: String(uncachedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then both profiles are requested with that accountID, since it can't be told apart from a real one and the
        // public profile is what loads the missing personal details
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0, {policyID: policy.id, accountID: uncachedAccountID});
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0, {accountID: uncachedAccountID});

        // When the public profile returns the member's personal details
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[uncachedAccountID]: TestHelper.buildPersonalDetails(uncachedEmail, uncachedAccountID, 'Uncached')});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page shows the member
        expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        expect(screen.getAllByText('Uncached User').length).toBeGreaterThan(0);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not load the profile when the cached personal details are a placeholder without the optimistic flag', async () => {
        // Given a member whose only cached personal details are a placeholder under the accountID generated from their
        // email, written by a flow that doesn't flag it as optimistic, and no invite in flight
        const placeholderEmail = 'placeholder@example.com';
        const placeholderAccountID = generateAccountID(placeholderEmail);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[placeholderAccountID]: TestHelper.buildPersonalDetails(placeholderEmail, placeholderAccountID, 'Placeholder')});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {[placeholderEmail]: {email: placeholderEmail, role: CONST.POLICY.ROLE.USER}},
            });
        });

        // When the admin opens their profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(placeholderAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the page shows the member but nothing is requested, because the server would reject the generated accountID
        expect(screen.getByTestId('WorkspaceMemberDetailsPage')).toBeOnTheScreen();
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE, 0);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    // Builds the container a dropdown field would open, the way the field does when pressed
    const renderFieldDropdown = (testID: string) => {
        const fieldProps: unknown = screen.UNSAFE_getAllByType(DropdownField).find((dropdownField) => dropdownField.props.testID === testID)?.props;
        if (!hasRenderDropdown(fieldProps)) {
            throw new Error(`No dropdown field with testID ${testID}`);
        }
        const dropdown = fieldProps.renderDropdown({
            isVisible: true,
            onClose: () => {},
            anchorPosition: {horizontal: 0, vertical: 0},
            anchorAlignment: {horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP},
            shouldMeasureAnchorPositionFromTop: true,
            shouldSwitchPositionIfOverflow: false,
            popoverWidth: CONST.POPOVER_DROPDOWN_WIDTH,
            popoverHeight: CONST.POPOVER_DROPDOWN_MAX_HEIGHT,
        });
        return dropdown;
    };

    const openFieldDropdown = (testID: string) => {
        const dropdown = renderFieldDropdown(testID);
        if (!isValuePickerPopover(dropdown)) {
            throw new Error(`The ${testID} field does not open a value list`);
        }
        return dropdown.props;
    };

    const openRoleDropdown = () => {
        const dropdown = renderFieldDropdown('member-role-menu-item');
        const dropdownProps = isValidElement<{children?: ReactNode; onModalHide?: () => void}>(dropdown) ? dropdown.props : undefined;
        const roleList: unknown = dropdownProps?.children;
        if (!isRoleSelectionList(roleList)) {
            throw new Error('The role field does not open a role list');
        }
        // The dropdown never finishes closing under Jest, so tests call its hide callback themselves
        return {...roleList.props, finishClosing: () => dropdownProps?.onModalHide?.()};
    };

    it('hides Remove from the More menu when the admin cannot remove the member', async () => {
        // Given the admin opens their own profile, which they can leave but never remove
        const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When they open the More menu
        await openMoreMenu();

        // Then Remove is not offered at all, rather than shown disabled
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'))).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('offers Transfer owner instead of Remove on the owner profile', async () => {
        const ownerFundID = '1';

        // Given an admin who is not the owner, with a payment card saved so native offers the transfer, opens the owner's profile
        await act(async () => {
            await Onyx.set(ONYXKEYS.FUND_LIST, createMock<FundList>({[ownerFundID]: {}}));
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(ownerAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When they open the More menu
        await openMoreMenu();

        // Then the owner can be handed over but not removed
        expect(screen.getByText(TestHelper.translateLocal('workspace.people.transferOwner'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.removeWorkspaceMemberButtonTitle'))).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('saves a role picked from the inline dropdown without opening the role page', async () => {
        const updateRoleSpy = jest.spyOn(MemberActions, 'updateWorkspaceMembersRole').mockImplementation(() => {});
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // Given the admin is on a member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When they open the role dropdown
        const roleList = openRoleDropdown();
        const auditorItem = roleList.data.find((item) => item.value === CONST.POLICY.ROLE.AUDITOR);

        // Then the member's role is checked in its usual place rather than moved to the top, as on the role page
        expect(roleList.data.findIndex((item) => item.isSelected)).toBeGreaterThan(0);
        expect(roleList.data.find((item) => item.isSelected)?.value).toBe(CONST.POLICY.ROLE.USER);

        // When they pick Auditor
        if (!auditorItem) {
            throw new Error('Auditor is not offered');
        }
        act(() => {
            roleList.onSelectRow(auditorItem);
            roleList.finishClosing();
        });

        // Then the role is saved in place, with no page pushed
        expect(updateRoleSpy).toHaveBeenCalledWith(expect.objectContaining({id: policy.id}), [invitedEmail], [invitedAccountID], CONST.POLICY.ROLE.AUDITOR);
        expect(navigateSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('saves a role picked from the inline dropdown only once the dropdown has closed', async () => {
        const updateRoleSpy = jest.spyOn(MemberActions, 'updateWorkspaceMembersRole').mockImplementation(() => {});
        // Given the admin is on a member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When they pick Auditor
        const roleList = openRoleDropdown();
        const auditorItem = roleList.data.find((item) => item.value === CONST.POLICY.ROLE.AUDITOR);
        if (!auditorItem) {
            throw new Error('Auditor is not offered');
        }
        act(() => roleList.onSelectRow(auditorItem));

        // Then nothing is saved while the dropdown is still closing, since saving RuleBot's role opens a modal that iOS can't present then
        expect(updateRoleSpy).not.toHaveBeenCalled();

        // When the dropdown has closed
        act(() => roleList.finishClosing());

        // Then the role is saved
        expect(updateRoleSpy).toHaveBeenCalledWith(expect.objectContaining({id: policy.id}), [invitedEmail], [invitedAccountID], CONST.POLICY.ROLE.AUDITOR);
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not save the role when the member keeps their current one', async () => {
        const updateRoleSpy = jest.spyOn(MemberActions, 'updateWorkspaceMembersRole').mockImplementation(() => {});

        // Given the admin is on a member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When they pick the role the member already has
        const roleList = openRoleDropdown();
        const currentRoleItem = roleList.data.find((item) => item.isSelected);
        if (!currentRoleItem) {
            throw new Error('The current role is not checked');
        }
        act(() => {
            roleList.onSelectRow(currentRoleItem);
            roleList.finishClosing();
        });

        // Then nothing is sent, since there is no change
        expect(updateRoleSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('saves a work arrangement picked from the inline dropdown', async () => {
        const setWorkArrangementSpy = jest.spyOn(DistanceRateActions, 'setEmployeeWorkArrangement').mockImplementation(() => {});

        // Given an office based member on a home and office workspace
        const unmount = await setupWorkArrangement({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, memberArrangement: true});

        // When the admin picks Remote or mobile
        const dropdown = openFieldDropdown('member-work-arrangement-menu-item');
        act(() => dropdown.onItemSelected?.({value: dropdown.items.at(1)?.value, text: '', keyForList: ''}));

        // Then the member is saved as having no regular workplace
        expect(setWorkArrangementSpy).toHaveBeenCalledWith(expect.objectContaining({id: policy.id}), [invitedAccountID], false, expect.anything());
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('closes the keyboard before a row navigates, so a focused custom field saves first', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        let navigateAfterKeyboardCloses: (() => void) | undefined;
        const dismissSpy = jest.spyOn(KeyboardUtils, 'dismiss').mockImplementation((options) => {
            navigateAfterKeyboardCloses = options?.afterTransition;
            return Promise.resolve();
        });

        // Given a member with an approver, while a custom field holds the keyboard
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ownerEmail,
                employeeList: {
                    [invitedEmail]: {email: invitedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: adminPayerEmail},
                    [adminPayerEmail]: {email: adminPayerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
            });
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When the admin taps the approver row
        fireEvent.press(await screen.findByTestId('member-approver-menu-item'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the keyboard is closed first and the workflow opens only once it has
        expect(dismissSpy).toHaveBeenCalled();
        expect(navigateSpy).not.toHaveBeenCalled();
        act(() => navigateAfterKeyboardCloses?.());
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policy.id, adminPayerEmail, undefined, invitedEmail));
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('closes the keyboard before the tag visibility row navigates', async () => {
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        let navigateAfterKeyboardCloses: (() => void) | undefined;
        const dismissSpy = jest.spyOn(KeyboardUtils, 'dismiss').mockImplementation((options) => {
            navigateAfterKeyboardCloses = options?.afterTransition;
            return Promise.resolve();
        });

        // Given a Control workspace with a tag list, while a custom field holds the keyboard
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TAG_VISIBILITY]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {areTagsEnabled: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, {
                Department: {name: 'Department', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
            });
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When the admin taps the Department visibility row
        fireEvent.press(await screen.findByTestId('member-tag-visibility-menu-item-0'), {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the keyboard is closed first, so the custom field saves, and the tag visibility page opens only once it has
        expect(dismissSpy).toHaveBeenCalled();
        expect(navigateSpy).not.toHaveBeenCalled();
        act(() => navigateAfterKeyboardCloses?.());
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_MEMBER_DETAILS_TAG_VISIBILITY.getRoute(policy.id, invitedAccountID, 0));
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('closes the keyboard when a field opens its dropdown', async () => {
        const keyboardDismissSpy = jest.spyOn(Keyboard, 'dismiss');

        // Given a member whose role, work arrangement and travel access open dropdowns
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_MEMBER_ACCESS, CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                travelSettings: {spotnanaCompanyID: 'company1'},
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
            });
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When each field opens its dropdown
        // Then each closes the keyboard first, so the bottom sheet opens at the bottom of the screen rather than above the keyboard
        for (const testID of ['member-role-menu-item', 'member-work-arrangement-menu-item', 'member-travel-access-menu-item']) {
            keyboardDismissSpy.mockClear();
            const fieldProps: Partial<ComponentProps<typeof DropdownField>> =
                screen.UNSAFE_getAllByType(DropdownField).find((dropdownField) => dropdownField.props.testID === testID)?.props ?? {};
            act(() => fieldProps.onOpen?.());
            expect(keyboardDismissSpy).toHaveBeenCalledTimes(1);
        }
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('saves travel access picked from the inline dropdown', async () => {
        const setTravelAccessSpy = jest.spyOn(TravelActions, 'setPolicyTravelMemberAccess').mockImplementation(() => {});

        // Given a member who can book travel on a workspace set up for travel, with travel access per member turned on
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_MEMBER_ACCESS]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {travelSettings: {spotnanaCompanyID: 'company1'}});
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When the admin opens Travel access, which lists its options in place like Work arrangement, and picks No
        const dropdown = openFieldDropdown('member-travel-access-menu-item');
        expect(dropdown.items.map((item) => item.label)).toEqual([TestHelper.translateLocal('common.yes'), TestHelper.translateLocal('common.no')]);
        act(() => dropdown.onItemSelected?.({value: dropdown.items.at(1)?.value, text: '', keyForList: ''}));

        // Then the member's travel access is turned off
        expect(setTravelAccessSpy).toHaveBeenCalledWith(expect.objectContaining({id: policy.id}), [{email: invitedEmail, accountID: invitedAccountID}], false);

        // When the admin picks the access the member already has
        setTravelAccessSpy.mockClear();
        act(() => dropdown.onItemSelected?.({value: dropdown.items.at(0)?.value, text: '', keyForList: ''}));

        // Then nothing is saved
        expect(setTravelAccessSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not save travel access picked after the admin lost edit access', async () => {
        const setTravelAccessSpy = jest.spyOn(TravelActions, 'setPolicyTravelMemberAccess').mockImplementation(() => {});

        // Given the admin has Travel access open for a member who can book travel
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_MEMBER_ACCESS]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {travelSettings: {spotnanaCompanyID: 'company1'}});
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        openFieldDropdown('member-travel-access-menu-item');

        // When the member turns out to be still being added while the list is open, which the server can't change yet, and the admin picks No from it
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {employeeList: {[invitedEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}});
        });
        await waitForBatchedUpdatesWithAct();
        const dropdown = openFieldDropdown('member-travel-access-menu-item');
        act(() => dropdown.onItemSelected?.({value: dropdown.items.at(1)?.value, text: '', keyForList: ''}));

        // Then nothing is saved, the same as on the full Travel access page
        expect(setTravelAccessSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not save a work arrangement or office picked from a field the viewer cannot change', async () => {
        const setWorkArrangementSpy = jest.spyOn(DistanceRateActions, 'setEmployeeWorkArrangement').mockImplementation(() => {});
        const updateOfficeSpy = jest.spyOn(DistanceRateActions, 'updateEmployeeOfficeLocation').mockImplementation(() => {});

        // Given an Auditor, who can see members but not change them, on their own profile in a home and office workspace with offices
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                role: CONST.POLICY.ROLE.AUDITOR,
                employeeList: {[selfEmail]: {role: CONST.POLICY.ROLE.AUDITOR, hasOfficeWorkArrangement: true, officeID: 'OFFICE1'}},
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
                officeLocations: {
                    OFFICE1: {name: 'Headquarters', address: {addressStreet: '88 Kearny St', city: 'San Francisco', state: 'CA', zipCode: '94108', country: 'US'}, isDefault: true},
                    OFFICE2: {name: 'New Jersey Office', address: {addressStreet: '900 Asbury Ave', city: 'Ocean City', state: 'NJ', zipCode: '08226', country: 'US'}},
                },
            });
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(selfAccountID)});
        await waitForBatchedUpdatesWithAct();

        // When a list still open from before the role changed hands over a pick
        const workArrangementDropdown = openFieldDropdown('member-work-arrangement-menu-item');
        act(() => workArrangementDropdown.onItemSelected?.({value: workArrangementDropdown.items.at(1)?.value, text: '', keyForList: ''}));
        const officeDropdown = openFieldDropdown('member-office-location-menu-item');
        act(() => officeDropdown.onItemSelected?.({value: 'OFFICE2', text: '', keyForList: ''}));

        // Then nothing is saved, the same as on the full pages
        expect(setWorkArrangementSpy).not.toHaveBeenCalled();
        expect(updateOfficeSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not save a role picked for a member who became the owner before the dropdown closed', async () => {
        const updateRoleSpy = jest.spyOn(MemberActions, 'updateWorkspaceMembersRole').mockImplementation(() => {});

        // Given the admin picked Auditor for a member, and the dropdown is still closing
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const roleList = openRoleDropdown();
        const auditorItem = roleList.data.find((item) => item.value === CONST.POLICY.ROLE.AUDITOR);
        if (!auditorItem) {
            throw new Error('Auditor is not offered');
        }
        act(() => roleList.onSelectRow(auditorItem));

        // When the member becomes the workspace owner, whose role can't change, and the dropdown then finishes closing
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {owner: invitedEmail});
        });
        await waitForBatchedUpdatesWithAct();
        act(() => openRoleDropdown().finishClosing());

        // Then the role is not saved
        expect(updateRoleSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not save Admin picked by an admin who became a People Admin before the dropdown closed', async () => {
        const updateRoleSpy = jest.spyOn(MemberActions, 'updateWorkspaceMembersRole').mockImplementation(() => {});

        // Given the admin picked Admin for a member, and Android keeps the hide callback from that render
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const roleList = openRoleDropdown();
        const adminItem = roleList.data.find((item) => item.value === CONST.POLICY.ROLE.ADMIN);
        if (!adminItem) {
            throw new Error('Admin is not offered');
        }
        act(() => roleList.onSelectRow(adminItem));

        // When the admin becomes a People Admin, who can still edit the member but can't assign Admin, and the old hide callback runs
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {employeeList: {[selfEmail]: {role: CONST.POLICY.ROLE.PEOPLE_ADMIN}}});
        });
        await waitForBatchedUpdatesWithAct();
        act(() => roleList.finishClosing());

        // Then the role is not saved
        expect(updateRoleSpy).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('saves a custom field when it loses focus, and only when its value changed', async () => {
        const updateCustomFieldSpy = jest.spyOn(PolicyActions, 'updateMemberCustomField').mockImplementation(() => {});

        // Given a Control workspace member whose first custom field is set
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {employeeList: {[invitedEmail]: {employeeUserID: 'Designer'}}});
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const input = await screen.findByTestId('member-customField1-menu-item');

        // When the admin focuses the field and leaves it untouched
        fireEvent(input, 'focus');
        fireEvent(input, 'blur');

        // Then nothing is saved
        expect(updateCustomFieldSpy).not.toHaveBeenCalled();

        // When the admin types a new value and leaves the field
        fireEvent(input, 'focus');
        fireEvent.changeText(input, ' Engineer ');
        fireEvent(input, 'blur');

        // Then the trimmed value is saved against the stored one
        expect(updateCustomFieldSpy).toHaveBeenCalledWith(policy.id, invitedEmail, 'customField1', 'Engineer', 'Designer', false);
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('refuses a custom field value with an HTML tag and shows the error under the field', async () => {
        const updateCustomFieldSpy = jest.spyOn(PolicyActions, 'updateMemberCustomField').mockImplementation(() => {});

        // Given a Control workspace member whose first custom field is set
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {employeeList: {[invitedEmail]: {employeeUserID: 'Designer'}}});
        });
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();
        const input = await screen.findByTestId('member-customField1-menu-item');

        // When the admin types a value with an HTML tag and leaves the field
        fireEvent(input, 'focus');
        fireEvent.changeText(input, '<b>EMP-1</b>');
        fireEvent(input, 'blur');

        // Then nothing is saved and the same error the old form page gave is shown
        expect(updateCustomFieldSpy).not.toHaveBeenCalled();
        expect(await screen.findByText(TestHelper.translateLocal('common.error.invalidCharacter'))).toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows a rejected custom field save under the field, and dismissing it clears only that error', async () => {
        // Given a custom field save the server rejected for a Control workspace member
        const errorMessage = 'Custom field could not be saved';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {[invitedEmail]: {employeeUserID: 'Designer', errorFields: {employeeUserID: {customFieldError: errorMessage}}}},
            });
        });

        // When the admin opens the member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the error shows with the field
        expect(await screen.findByText(errorMessage)).toBeOnTheScreen();

        // When the admin dismisses it
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.dismiss')));
        await waitForBatchedUpdatesWithAct();

        // Then the error is cleared and the stored value stays
        const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.errorFields?.employeeUserID).toBeUndefined();
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.employeeUserID).toBe('Designer');
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows a rejected role change under the role field, and dismissing it also clears it from the members list', async () => {
        // Given a role change the server rejected, stored once for the role field and once for the members list row
        const errorMessage = 'Role could not be saved';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                employeeList: {
                    [invitedEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: {roleError: errorMessage}, errorFields: {role: {roleError: errorMessage}}},
                },
            });
        });

        // When the admin opens the member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the error shows with the role field
        expect(await screen.findByText(errorMessage)).toBeOnTheScreen();

        // When the admin dismisses it
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.dismiss')));
        await waitForBatchedUpdatesWithAct();

        // Then the error is gone from both views, so the members list row is no longer disabled, and the member keeps their role
        const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.errorFields?.role).toBeUndefined();
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.errors).toBeUndefined();
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.pendingAction).toBeUndefined();
        expect(updatedPolicy?.employeeList?.[invitedEmail]?.role).toBeDefined();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('hides the Workflow and Expense details groups when none of their rows apply', async () => {
        // Given a Collect workspace with approvals turned off, so neither the approver nor the Control only fields show
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
        });

        // When the admin opens a member's profile
        const {unmount} = renderPage({policyID: policy.id, accountID: String(invitedAccountID)});
        await waitForBatchedUpdatesWithAct();

        // Then the empty groups are gone along with their headings, while Member details stays
        expect(await screen.findByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.memberDetails'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.workflow'))).not.toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.people.memberDetailsPage.expenseDetails'))).not.toBeOnTheScreen();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
