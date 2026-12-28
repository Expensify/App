import {act, render} from '@testing-library/react-native';

import ProactiveAppReviewModalManager from '@components/ProactiveAppReviewModalManager';

import {KEYS_TO_PRESERVE_ON_SIGN_OUT} from '@libs/actions/SignInRedirect';
import * as API from '@libs/API';
import DateUtils from '@libs/DateUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type ModalProps = {
    isVisible: boolean;
    onPositive: () => void;
    onNegative: () => void;
    onSkip: () => void;
};

const modal: {props?: ModalProps} = {};

/** Read through a call so the assertions are not narrowed by the resets between renders. */
function getModalProps(): ModalProps | undefined {
    return modal.props;
}

jest.mock('@components/ProactiveAppReviewModal', () => {
    return (props: ModalProps) => {
        modal.props = props;
        return null;
    };
});
jest.mock('@libs/actions/StoreReview');
jest.mock('@libs/API');
// The prompt renders before the personal details list hydrates, so the hook still returns the
// CONST.DEFAULT_NUMBER_ID placeholder when the user answers. That is the state the reported loop
// happens in, so the tests must run against it rather than a conveniently populated account.
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 0, email: undefined}));

const mockAPI = jest.mocked(API);

const ACCOUNT_ID = 1;
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const SIXTY_ONE_DAYS_AGO = DateUtils.getDBTime(Date.now() - 61 * DAY_IN_MS);

/** A skipped review eligible to be prompted again, as returned on a full app load. */
const STALE_SERVER_NVP = {trigger: 'submit', response: 'skip', lastPrompt: SIXTY_ONE_DAYS_AGO} as const;

function renderManager() {
    return render(<ProactiveAppReviewModalManager />);
}

describe('ProactiveAppReviewModalManager', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        modal.props = undefined;
        // Emulate the real API layer: apply optimisticData to Onyx, then a 200 with empty onyxData.
        // @ts-expect-error test mock
        mockAPI.write.mockImplementation((command, params, onyxData) => {
            if (!onyxData?.optimisticData) {
                return;
            }
            Onyx.update(onyxData.optimisticData);
        });
        return Onyx.clear()
            .then(() => Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'test@expensify.com'}))
            .then(waitForBatchedUpdates);
    });

    it('waits for the active modal without blocking reviews for a report left in Search', async () => {
        // Given the self-submit explainer is open when another submission triggers a review
        await Onyx.set(ONYXKEYS.NVP_SELF_SUBMIT_EXPLAINER_REPORT_ID, '123');
        await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: true});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();
        renderManager();
        await waitForBatchedUpdates();
        expect(getModalProps()?.isVisible).toBe(false);

        // When the modal closes while the report ID remains saved on the account
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: false});
            await waitForBatchedUpdates();
        });

        // Then the unrelated review trigger is still eligible
        expect(getModalProps()?.isVisible).toBe(true);
    });

    it('stays closed after a negative response when the authoritative NVP comes back without lastPrompt', async () => {
        // Given the server asked us to prompt
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();

        renderManager();
        await waitForBatchedUpdates();

        expect(getModalProps()?.isVisible).toBe(true);

        // When the user taps "Not really."
        await act(async () => {
            getModalProps()?.onNegative();
            await waitForBatchedUpdates();
        });

        expect(getModalProps()?.isVisible).toBe(false);

        // And when the authoritative nvp_appReview lands (jsonCode 200, response persisted, no lastPrompt)
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'negative'});
            await waitForBatchedUpdates();
        });

        // Then the modal must stay closed
        expect(getModalProps()?.isVisible).toBe(false);
    });

    it('stays closed after skipping when the authoritative NVP comes back without lastPrompt', async () => {
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();

        renderManager();
        await waitForBatchedUpdates();

        expect(getModalProps()?.isVisible).toBe(true);

        await act(async () => {
            getModalProps()?.onSkip();
            await waitForBatchedUpdates();
        });

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip'});
            await waitForBatchedUpdates();
        });

        expect(getModalProps()?.isVisible).toBe(false);
    });

    it('does not re-open while the stale server NVP keeps landing during sign-in (#99564)', async () => {
        // Given an account the server keeps describing as "prompted 61 days ago, skipped".
        // On sign-in that payload lands more than once while the rest of the account data streams in.
        await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, STALE_SERVER_NVP);
        await waitForBatchedUpdates();

        renderManager();
        await waitForBatchedUpdates();

        expect(getModalProps()?.isVisible).toBe(true);

        await act(async () => {
            getModalProps()?.onNegative();
            await waitForBatchedUpdates();
        });

        expect(getModalProps()?.isVisible).toBe(false);

        // When the same authoritative payload lands again, overwriting the optimistic lastPrompt
        for (let i = 0; i < 3; i++) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, STALE_SERVER_NVP);
                await waitForBatchedUpdates();
            });

            // Then the modal must not come back
            expect(getModalProps()?.isVisible).toBe(false);
        }
    });

    it('stamps the prompt record with the signed-in account even before personal details hydrate (#99564)', async () => {
        // Given an account that is eligible for the 60-day re-prompt and whose personal details have not loaded yet
        await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, STALE_SERVER_NVP);
        await waitForBatchedUpdates();

        renderManager();
        await waitForBatchedUpdates();

        expect(getModalProps()?.isVisible).toBe(true);

        // When the user answers the prompt
        await act(async () => {
            getModalProps()?.onNegative();
            await waitForBatchedUpdates();
        });

        // Then the record is scoped to the session's account, not the CONST.DEFAULT_NUMBER_ID placeholder,
        // so the gate can still recognize it after the next sign-in
        const record = await new Promise<{accountID: number; lastPrompt: string} | undefined>((resolve) => {
            const connection = Onyx.connectWithoutView({
                key: ONYXKEYS.APP_REVIEW_LAST_PROMPT,
                callback: (value) => {
                    connection.unsubscribe();
                    resolve(value);
                },
            });
        });
        expect(record?.accountID).toBe(ACCOUNT_ID);
    });

    it('does not re-open on the next sign-in after the user already answered on this device (#99564)', async () => {
        await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, STALE_SERVER_NVP);
        await waitForBatchedUpdates();

        const firstRender = renderManager();
        await waitForBatchedUpdates();

        expect(getModalProps()?.isVisible).toBe(true);

        await act(async () => {
            getModalProps()?.onNegative();
            await waitForBatchedUpdates();
        });

        expect(getModalProps()?.isVisible).toBe(false);
        firstRender.unmount();

        // When the user signs out and signs back in, so the server's untouched copy is all that is
        // left of nvp_appReview. Clear with the real sign-out list rather than a hand-written one:
        // passing [APP_REVIEW_LAST_PROMPT] here would assert the gate while assuming the very thing
        // under test, and would stay green if the key were dropped from the sign-out path.
        await act(async () => {
            await Onyx.clear(KEYS_TO_PRESERVE_ON_SIGN_OUT);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'test@expensify.com'});
            await Onyx.set(ONYXKEYS.NVP_APP_REVIEW, STALE_SERVER_NVP);
            await waitForBatchedUpdates();
        });

        modal.props = undefined;
        renderManager();
        await waitForBatchedUpdates();

        // Then the prompt the user already answered must not come back
        expect(getModalProps()?.isVisible).toBe(false);
    });
});
