/** Covers creating a real workspace before sharing a tracked expense with an accountant. */
import {act, render} from '@testing-library/react-native';

import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import useRestrictedPolicyCreationModal from '@hooks/useRestrictedPolicyCreationModal';

import Navigation from '@libs/Navigation/Navigation';

import MoneyRequestAccountantSelector from '@pages/iou/request/MoneyRequestAccountantSelector';
import DynamicIOURequestStepAccountant from '@pages/iou/request/step/DynamicIOURequestStepAccountant';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {getGlobalFetchMock, getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@pages/iou/request/step/withWritableReportOrNotFound', () => (Component: React.ComponentType<Record<string, unknown>>) => Component);
jest.mock(
    '@pages/iou/request/step/StepScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/iou/request/MoneyRequestAccountantSelector', () => jest.fn(() => null));
jest.mock('@hooks/useActivePolicy', () => () => undefined);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 3, email: 'rory@expensifail.com', localCurrencyCode: 'USD'}));
jest.mock('@hooks/useHasActiveAdminPolicies', () => jest.fn(() => false));
jest.mock('@hooks/useHasOwnedPaidPolicy', () => () => false);
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useLastWorkspaceNumber', () => () => 0);
jest.mock('@hooks/useDynamicBackPath', () => () => undefined);
jest.mock('@hooks/useRestrictedPolicyCreationModal', () => jest.fn(() => ({isRestrictedPolicyCreation: false, showRestrictedPolicyCreationModal: jest.fn()})));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
}));

function renderPage() {
    render(
        <DynamicIOURequestStepAccountant
            {...createMock<React.ComponentProps<typeof DynamicIOURequestStepAccountant>>({
                route: {
                    key: 'accountant-test',
                    name: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ACCOUNTANT,
                    params: {action: CONST.IOU.ACTION.SHARE, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 'tracked-expense', reportID: 'self-dm'},
                },
            })}
        />,
    );
    const props = jest.mocked(MoneyRequestAccountantSelector).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Accountant selector was not rendered');
    }
    return props;
}

describe('sharing with an accountant without an admin workspace', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        global.fetch = getGlobalFetchMock();
        jest.mocked(useHasActiveAdminPolicies).mockReturnValue(false);
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}tracked-expense`, {transactionID: 'tracked-expense'});
    });

    it('creates one real Collect workspace before confirmation and preserves the selected accountant', async () => {
        // Given a tracked expense with no admin workspace
        const selector = renderPage();
        await getOnyxData({key: ONYXKEYS.COLLECTION.POLICY, callback: (policies) => expect(policies).toEqual({})});
        jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockImplementationOnce(
            jest.requireActual<{default: typeof Navigation.setNavigationActionToMicrotaskQueue}>('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue').default,
        );

        // When the accountant is selected and the user continues twice before confirmation opens
        await act(async () => {
            selector.onAccountantSelected({accountID: 4, login: 'accountant@expensifail.com'});
            selector.onFinish();
            selector.onFinish();
            await waitForBatchedUpdates();
        });

        // Then confirmation uses a real workspace expense chat without losing the accountant
        let policyID: string | undefined;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.POLICY,
            callback: (policyCollection) => {
                const policies = Object.values(policyCollection ?? {}).filter(Boolean);
                expect(policies).toHaveLength(1);
                expect(policies.at(0)?.type).toBe(CONST.POLICY.TYPE.TEAM);
                policyID = policies.at(0)?.id;
            },
        });
        await getOnyxData({key: ONYXKEYS.COLLECTION.POLICY_DRAFTS, callback: (policies) => expect(policies).toEqual({})});
        let draft: OnyxEntry<Transaction>;
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}tracked-expense`,
            callback: (transaction) => {
                draft = transaction;
            },
        });
        expect(draft?.accountant).toMatchObject({accountID: 4});
        expect(draft?.participants?.at(0)?.policyID).toBe(policyID);
        expect(draft?.reportID).toBe(draft?.participants?.at(0)?.reportID);
        await getOnyxData({key: `${ONYXKEYS.COLLECTION.REPORT}${draft?.reportID}`, callback: (report) => expect(report).toMatchObject({policyID})});
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.SHARE, CONST.IOU.TYPE.SUBMIT, 'tracked-expense', draft?.reportID, undefined, true),
        );
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('keeps the creation restriction before any workspace is created', async () => {
        // Given a domain that disallows workspace creation
        const showRestrictedPolicyCreationModal = jest.fn();
        jest.mocked(useRestrictedPolicyCreationModal).mockReturnValueOnce({isRestrictedPolicyCreation: true, showRestrictedPolicyCreationModal});
        const selector = renderPage();

        // When the user continues after choosing an accountant
        await act(async () => selector.onFinish());

        // Then the restriction is shown without creating a workspace or navigating
        expect(showRestrictedPolicyCreationModal).toHaveBeenCalledTimes(1);
        await getOnyxData({key: ONYXKEYS.COLLECTION.POLICY, callback: (policies) => expect(policies).toEqual({})});
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
