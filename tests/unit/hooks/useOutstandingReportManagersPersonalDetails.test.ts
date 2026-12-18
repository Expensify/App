import {renderHook, waitFor} from '@testing-library/react-native';

import useOutstandingReportManagersPersonalDetails from '@hooks/useOutstandingReportManagersPersonalDetails';

import ONYXKEYS from '@src/ONYXKEYS';
import type {OutstandingReportsByPolicyIDDerivedValue} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

const ACCOUNT_ID_ALICE = 1;
const ACCOUNT_ID_BOB = 2;
const ACCOUNT_ID_CAROL = 3;

const alice = {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'};
const bob = {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com'};
const carol = {accountID: ACCOUNT_ID_CAROL, login: 'carol@test.com'};

describe('useOutstandingReportManagersPersonalDetails', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    it('should return only the personal details of the outstanding report managers across policies', async () => {
        // Given Alice and Bob manage outstanding reports on two policies, and Carol manages none
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID_ALICE]: alice, [ACCOUNT_ID_BOB]: bob, [ACCOUNT_ID_CAROL]: carol});
        const outstandingReportsByPolicyID: OutstandingReportsByPolicyIDDerivedValue = {
            policy1: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', managerID: ACCOUNT_ID_ALICE}},
            policy2: {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {reportID: '2', managerID: ACCOUNT_ID_BOB}},
        };

        // When the hook reads the managers of those reports
        const {result} = renderHook(() => useOutstandingReportManagersPersonalDetails(outstandingReportsByPolicyID));

        // Then it returns Alice and Bob, because a move checks who each destination report waits on, and leaves out Carol
        await waitFor(() => {
            expect(result.current[0]).toEqual({[ACCOUNT_ID_ALICE]: alice, [ACCOUNT_ID_BOB]: bob});
        });
    });

    it('should include a manager of several outstanding reports once', async () => {
        // Given Alice manages two outstanding reports on different policies
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID_ALICE]: alice, [ACCOUNT_ID_BOB]: bob});
        const outstandingReportsByPolicyID: OutstandingReportsByPolicyIDDerivedValue = {
            policy1: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', managerID: ACCOUNT_ID_ALICE}},
            policy2: {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {reportID: '2', managerID: ACCOUNT_ID_ALICE}},
        };

        // When the hook reads the managers of those reports
        const {result} = renderHook(() => useOutstandingReportManagersPersonalDetails(outstandingReportsByPolicyID));

        // Then Alice is the only entry, because the details are keyed by manager, not by report
        await waitFor(() => {
            expect(result.current[0]).toEqual({[ACCOUNT_ID_ALICE]: alice});
        });
    });

    it('should return no personal details when there are no outstanding reports', async () => {
        // Given personal details exist but there are no outstanding reports to move an expense to
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID_ALICE]: alice});

        // When the hook reads the managers of missing and empty outstanding reports
        const {result: missingResult} = renderHook(() => useOutstandingReportManagersPersonalDetails(undefined));
        const {result: emptyResult} = renderHook(() => useOutstandingReportManagersPersonalDetails({}));

        // Then both return nothing, because there is no manager to look up
        await waitFor(() => {
            expect(missingResult.current[0]).toEqual({});
            expect(emptyResult.current[0]).toEqual({});
        });
    });

    it('should update when a manager personal details change in Onyx', async () => {
        // Given Alice manages an outstanding report but her personal details are not loaded yet
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID_BOB]: bob});
        const outstandingReportsByPolicyID: OutstandingReportsByPolicyIDDerivedValue = {
            policy1: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', managerID: ACCOUNT_ID_ALICE}},
        };
        const {result} = renderHook(() => useOutstandingReportManagersPersonalDetails(outstandingReportsByPolicyID));
        await waitFor(() => {
            expect(result.current[0]).toEqual({});
        });

        // When Alice's personal details arrive
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID_ALICE]: alice});

        // Then the hook returns them, so the move check can read her login
        await waitFor(() => {
            expect(result.current[0]).toEqual({[ACCOUNT_ID_ALICE]: alice});
        });
    });
});
