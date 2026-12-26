import {act, render, waitFor} from '@testing-library/react-native';

import type * as DiscardHookModule from '@hooks/useDiscardChangesConfirmation';
import useFlowDiscardChangesConfirmation from '@hooks/useFlowDiscardChangesConfirmation';
import usePersonalBankAccountDiscardConfirmation from '@hooks/usePersonalBankAccountDiscardConfirmation';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {resetPersonalBankAccountForUpdate} from '@libs/actions/BankAccounts';
import getBankAccountPersonalInfo from '@libs/getBankAccountPersonalInfo';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import createSplitNavigator from '@libs/Navigation/AppNavigator/createSplitNavigator';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {RightModalNavigatorParamList, TabNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type * as ReactNavigation from '@react-navigation/native';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {NavigationContainer, StackActions, useNavigation} from '@react-navigation/native';
import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import {MockModalActions, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => jest.requireActual<typeof ReactNavigation>('@react-navigation/native'));
jest.mock('@hooks/useDiscardChangesConfirmation', () => jest.requireActual<typeof DiscardHookModule>('@hooks/useDiscardChangesConfirmation/index.web.ts'));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getIsNarrowLayout', () => jest.fn());
jest.mock('@hooks/useConfirmModal', () => jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal').default);
jest.mock('@components/Modal/Global/ModalContext', () => jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal').createMockModalContextModule());
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));

const EDITOR = SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS;
const VERIFICATION = SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE;
const BANK = SCREENS.SETTINGS.DYNAMIC_ADD_US_BANK_ACCOUNT;
const WALLET = SCREENS.SETTINGS.WALLET.ROOT;
const UPDATE_BANK = SCREENS.SETTINGS.UPDATE_PERSONAL_BANK_ACCOUNT;
const BANK_ACCOUNT_ID = 123;
const TEST_SCREENS = [EDITOR, VERIFICATION, BANK, WALLET, UPDATE_BANK];
const RootStack = createRootStackNavigator();
const TabNav = createBottomTabNavigator<TabNavigatorParamList>();
const RightModal = createSplitNavigator<RightModalNavigatorParamList>();
const Settings = createPlatformStackNavigator<ParamListBase>();
let rhpNavigation: Pick<NavigationProp<ParamListBase>, 'goBack'> | undefined;
let flowNames: readonly string[] = [];
let pendingInput = '';
const discard = jest.fn(() => {
    pendingInput = '';
});
const leave = jest.fn();

function EmptyScreen() {
    return null;
}

function GuardedStep() {
    useFlowDiscardChangesConfirmation({screenNames: flowNames, getHasUnsavedChanges: () => !!pendingInput, onDiscard: discard, onLeave: leave});
    return null;
}

function UpdateBankStep() {
    usePersonalBankAccountDiscardConfirmation({isUpdating: true, onDiscard: discard, onLeave: leave});
    return null;
}

function getScreenComponent(name: string) {
    if (name === WALLET) {
        return EmptyScreen;
    }
    return name === UPDATE_BANK ? UpdateBankStep : GuardedStep;
}

function SettingsStack() {
    return (
        <Settings.Navigator>
            {TEST_SCREENS.map((name) => (
                <Settings.Screen
                    key={name}
                    name={name}
                    component={getScreenComponent(name)}
                />
            ))}
        </Settings.Navigator>
    );
}

function RightModalStack() {
    const navigation = useNavigation();
    useEffect(() => {
        rhpNavigation = navigation;
        return () => {
            rhpNavigation = undefined;
        };
    }, [navigation]);
    return (
        <RightModal.Navigator
            defaultCentralScreen={SCREENS.RIGHT_MODAL.SETTINGS}
            parentRoute={CONST.NAVIGATION_TESTS.DEFAULT_PARENT_ROUTE}
        >
            <RightModal.Screen
                name={SCREENS.RIGHT_MODAL.SETTINGS}
                component={SettingsStack}
            />
        </RightModal.Navigator>
    );
}

function Tabs() {
    return (
        <TabNav.Navigator>
            <TabNav.Screen
                name={SCREENS.HOME}
                component={EmptyScreen}
            />
        </TabNav.Navigator>
    );
}

function renderFlow(openSteps: string[], names: readonly string[]) {
    flowNames = names;
    return render(
        <NavigationContainer
            ref={navigationRef}
            initialState={{
                index: 1,
                routes: [
                    {name: NAVIGATORS.TAB_NAVIGATOR, state: {routes: [{name: SCREENS.HOME}]}},
                    {
                        name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                        state: {routes: [{name: SCREENS.RIGHT_MODAL.SETTINGS, state: {index: openSteps.length - 1, routes: openSteps.map((name) => ({name}))}}]},
                    },
                ],
            }}
        >
            <RootStack.Navigator>
                <RootStack.Screen
                    name={NAVIGATORS.TAB_NAVIGATOR}
                    component={Tabs}
                />
                <RootStack.Screen
                    name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                    component={RightModalStack}
                />
            </RootStack.Navigator>
        </NavigationContainer>,
    );
}

function clickOutside() {
    act(() => rhpNavigation?.goBack());
}

describe('Settings form operation guards (web)', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        resetMockConfirmModal();
        discard.mockClear();
        leave.mockClear();
        pendingInput = 'Unsaved input';
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);
        jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
    });

    it.each([
        {steps: [EDITOR, VERIFICATION], names: [EDITOR, VERIFICATION]},
        {steps: [BANK, BANK], names: [BANK]},
    ])('Cancel preserves input and only Discard cleans it up: %p', async ({steps, names}) => {
        // Given a dirty editor covered by verification or a later bank substep
        renderFlow(steps, names);
        // When abandonment is attempted and then cancelled
        clickOutside();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(discard).not.toHaveBeenCalled();
        await act(async () => resolveShowConfirmModal({action: MockModalActions.CLOSE}));
        // Then the RHP and values remain until a subsequent confirmed discard
        expect(pendingInput).toBe('Unsaved input');
        expect(navigationRef.current?.getRootState().routes).toHaveLength(2);
        clickOutside();
        await act(async () => resolveShowConfirmModal({action: MockModalActions.CONFIRM}));
        await waitFor(() => expect(navigationRef.current?.getRootState().routes).toHaveLength(1));
        expect(discard).toHaveBeenCalledTimes(1);
        expect(pendingInput).toBe('');
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
    });

    it('returns from verification to the retained editor without prompting or clearing changes', () => {
        // Given the editor owns the pending operation beneath verification
        renderFlow([EDITOR, VERIFICATION], [EDITOR, VERIFICATION]);
        // When only verification is popped
        act(() => navigationRef.current?.goBack());
        // Then internal Back does not abandon the operation
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(discard).not.toHaveBeenCalled();
        expect(pendingInput).toBe('Unsaved input');
        expect(leave).not.toHaveBeenCalled();
    });

    it('elects direct-linked verification as owner when no editor exists underneath', () => {
        // Given verification was directly opened with pending changes
        renderFlow([VERIFICATION], [EDITOR, VERIFICATION]);
        // When the RHP is dismissed
        clickOutside();
        // Then verification itself provides fallback protection
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(discard).not.toHaveBeenCalled();
    });

    it('does not bypass confirmation for an unrelated replacement inside Settings', () => {
        // Given Settings hosts both the dirty editor and Wallet
        renderFlow([EDITOR], [EDITOR, VERIFICATION]);
        const key = navigationRef.current?.getRootState().routes.at(-1)?.state?.routes.at(0)?.state?.key;
        // When navigation replaces the pending operation with Wallet
        act(() => navigationRef.current?.dispatch({...StackActions.replace(WALLET), target: key}));
        // Then sharing a navigator does not grant a discard bypass
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('cleans up the flow when the user leaves it without changes', async () => {
        // Given a bank flow with two substeps and nothing edited, so leaving shows no prompt and Discard never runs
        pendingInput = '';
        renderFlow([BANK, BANK], [BANK]);
        // When the RHP is dismissed
        clickOutside();
        await waitFor(() => expect(navigationRef.current?.getRootState().routes).toHaveLength(1));
        // Then the flow's scratch state is still cleaned up, once
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(leave).toHaveBeenCalledTimes(1);
    });

    it('does not clean up when going back to an earlier substep', () => {
        // Given a bank flow with two substeps, where the first one owns the flow
        renderFlow([BANK, BANK], [BANK]);
        // When only the later substep is popped
        act(() => navigationRef.current?.goBack());
        // Then the user is still in the flow, so its state stays
        expect(leave).not.toHaveBeenCalled();
    });

    it('does not clean up when another substep replaces the first one', () => {
        // Given a direct-linked bank substep, which going back to a step not in the stack replaces
        pendingInput = '';
        renderFlow([BANK], [BANK]);
        const key = navigationRef.current?.getRootState().routes.at(-1)?.state?.routes.at(0)?.state?.key;
        // When another substep of the same flow replaces it
        act(() => navigationRef.current?.dispatch({...StackActions.replace(BANK), target: key}));
        // Then the user is still in the flow, so its state stays
        expect(leave).not.toHaveBeenCalled();
    });

    it('keeps protecting a submitted bank edit after another step replaces the first one, through the optimistic update and its rollback', async () => {
        // Given a bank account that lacks only a phone number, so the flow opens on the phone step, and the user submitted one
        const phoneNumber = '+14155550123';
        const savedDetails = {firstName: 'Jane', lastName: 'Doe', addressStreet: '1 Main St', addressCity: 'Austin', addressState: 'TX', addressZipCode: '73301'};
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: savedDetails}}});
        resetPersonalBankAccountForUpdate(BANK_ACCOUNT_ID, getBankAccountPersonalInfo(savedDetails));
        renderFlow([UPDATE_BANK], [UPDATE_BANK]);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, {phoneNumber});
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {companyPhone: phoneNumber}}}});
        });
        await waitForBatchedUpdatesWithAct();

        // When Back replaces that step while the saved account already holds the unconfirmed number, so a new screen reads it
        const settingsState = navigationRef.current?.getRootState().routes.at(-1)?.state?.routes.at(0)?.state;
        const replacedKey = settingsState?.routes.at(0)?.key;
        act(() => navigationRef.current?.dispatch({...StackActions.replace(UPDATE_BANK), target: settingsState?.key}));
        await waitForBatchedUpdatesWithAct();
        expect(navigationRef.current?.getRootState().routes.at(-1)?.state?.routes.at(0)?.state?.routes.at(0)?.key).not.toBe(replacedKey);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        // Then leaving asks first while the request is pending
        clickOutside();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        await act(async () => resolveShowConfirmModal({action: MockModalActions.CLOSE}));

        // And it still asks once the request failed and the account was rolled back
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {companyPhone: null}}}});
        });
        await waitForBatchedUpdatesWithAct();
        clickOutside();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
        expect(leave).not.toHaveBeenCalled();
    });
});
