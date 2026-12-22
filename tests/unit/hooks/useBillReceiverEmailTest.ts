import {renderHook, waitFor} from '@testing-library/react-native';

import useBillReceiverEmail from '@hooks/useBillReceiverEmail';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const RECEIVER_EMAIL = 'receiver@receiver.com';

let mockEnabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta)}));

describe('useBillReceiverEmail', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();

        // An admin of a Control policy whose private domain has a technical contact, so Classic lets them create bills
        await Onyx.set(ONYXKEYS.SESSION, {email: 'admin@receiver.com', accountID: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: undefined,
            archivedDate: undefined,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}99`, createMock<Domain>({accountID: 99, email: '+@receiver.com', validated: true, technicalContactEmail: RECEIVER_EMAIL}));
        await waitForBatchedUpdates();
    });

    it('returns the technical contact for a user with the newDotBillPay beta', async () => {
        // Given the user has the newDotBillPay beta
        mockEnabledBetas = [CONST.BETAS.NEW_DOT_BILL_PAY];

        // When the create menus check who receives the user's bills
        const {result} = renderHook(() => useBillReceiverEmail());

        // Then they get the technical contact, so they show Create bill
        await waitFor(() => expect(result.current).toBe(RECEIVER_EMAIL));
    });

    it('returns undefined for a user without the newDotBillPay beta', async () => {
        // Given the same user without the newDotBillPay beta
        mockEnabledBetas = [];

        // When the create menus check who receives the user's bills
        const {result} = renderHook(() => useBillReceiverEmail());
        await waitForBatchedUpdates();

        // Then there is no receiver, so Create bill stays hidden while bills are behind the beta
        expect(result.current).toBeUndefined();
    });
});
