import * as API from '@libs/API';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import {previewExpensifyCardPartialSettlement, queueExpensifyCardForBilling} from '@src/libs/actions/Card';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@src/libs/API/types';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const domainAccountID = 22588762;
const manualBillingKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING}${domainAccountID}` as const;
const cardSettingsKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}` as const;

OnyxUpdateManager();
describe('actions/Card', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        // Errors are stored already translated, so the English strings have to be loaded for the assertions below
        IntlStore.load(CONST.LOCALES.EN);
    });

    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeEach(() => {
        jest.clearAllMocks();
        mockFetch.succeed();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('queueExpensifyCardForBilling', () => {
        it('sends both amounts of a partial settlement and shows it as queued right away', async () => {
            // Given a workspace where the admin previewed 350 and was shown 400 as the rounded amount
            // When the partial settlement is confirmed
            queueExpensifyCardForBilling(domainAccountID, CONST.COUNTRY.US, {amount: 350, roundedAmount: 400});
            await waitForBatchedUpdates();

            // Then the label switches to the queued partial amount before the request lands, which hides the button
            await expect(getOnyxValue(manualBillingKey)).resolves.toEqual({type: 'partial', amount: 400});

            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then the partial command gets the entered and the rounded amount, so the backend can refuse a stale preview
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0, {
                feedCountry: CONST.COUNTRY.US,
                domainAccountID,
                amount: 350,
                roundedAmount: 400,
            });
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_FOR_BILLING, 0);
        });

        it('shows a full settlement as queued and sends it without amounts', async () => {
            // Given an admin settling the full balance
            // When it is confirmed
            queueExpensifyCardForBilling(domainAccountID, CONST.COUNTRY.US);
            await waitForBatchedUpdates();

            // Then the queued value is the same string the backend sends for a full settlement
            await expect(getOnyxValue(manualBillingKey)).resolves.toBe('true');

            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then it goes through the full settlement command, which settles everything outstanding
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_FOR_BILLING, 0, {feedCountry: CONST.COUNTRY.US, domainAccountID});
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0);
        });

        it('brings the button back and shows an error when the backend refuses the settlement', async () => {
            // Given a backend that rejects the request, for example because the transactions changed since the preview
            mockFetch.fail?.();

            // When a partial settlement is confirmed
            queueExpensifyCardForBilling(domainAccountID, CONST.COUNTRY.US, {amount: 350, roundedAmount: 400});
            await waitForBatchedUpdates();
            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then nothing is shown as queued anymore and the card settings carry the error the label displays
            await expect(getOnyxValue(manualBillingKey)).resolves.toBeFalsy();
            const cardSettings = await getOnyxValue(cardSettingsKey);
            expect(Object.values(cardSettings?.errorFields?.settleBalance ?? {}).at(0)).toBe('We couldn’t queue the settlement. Please try again.');
        });
    });

    describe('previewExpensifyCardPartialSettlement', () => {
        it('stores what the backend rounded the amount to and lets the flow continue', async () => {
            // Given a backend that rounds 350 up to 400 out of 1700 that can be settled
            mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                requestedAmount: 350,
                roundedAmount: 400,
                maximumAmount: 1700,
                isAboveMaximum: false,
                isEverythingEligible: false,
            }));

            // When 350 is previewed
            const result = await previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 350);
            await waitForBatchedUpdates();

            // Then the confirmation page can open with the rounded amount, and the form is no longer loading
            expect(result).toEqual({isReady: true});
            await expect(getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW)).resolves.toEqual({
                settlementType: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL,
                domainAccountID,
                feedCountry: CONST.COUNTRY.US,
                requestedAmount: 350,
                roundedAmount: 400,
                isEverythingEligible: false,
            });
            await expect(getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM)).resolves.toEqual(expect.objectContaining({isLoading: false}));
        });

        it('keeps the admin on the amount page when the amount is above what can be settled', async () => {
            // Given a backend reporting that 5000 is above the 1700 that can be settled early
            mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                requestedAmount: 5000,
                roundedAmount: 0,
                maximumAmount: 1700,
                isAboveMaximum: true,
                isEverythingEligible: false,
            }));

            // When 5000 is previewed
            const result = await previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 5000);
            await waitForBatchedUpdates();

            // Then the flow stops with the maximum for the error under the input, and nothing is left to confirm
            expect(result).toEqual({isReady: false, maximumAmount: 1700});
            const preview = await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW);
            expect(preview?.roundedAmount).toBeUndefined();
        });

        it('explains a failed settlement when the backend refuses to preview', async () => {
            // Given a domain with a failed settlement outstanding, which the backend answers with 402
            mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({jsonCode: CONST.JSON_CODE.PAYMENT_REQUIRED}));

            // When an amount is previewed
            const result = await previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 350);
            await waitForBatchedUpdates();

            // Then the flow stops, and the amount shows the failed settlement message rather than a generic error
            expect(result).toEqual({isReady: false});
            const form = await getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
            expect(form?.isLoading).toBe(false);
            expect(Object.values(form?.errorFields?.amount ?? {}).at(0)).toBe('You can’t settle a partial balance while a previous settlement has failed.');
        });

        it('stops loading and shows a generic error when the preview request itself fails', async () => {
            // Given a connection that drops while the preview is in flight, so the request rejects instead of answering
            jest.spyOn(API, 'makeRequestWithSideEffects').mockRejectedValueOnce(new Error('Network request failed'));

            // When an amount is previewed
            const result = await previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 350);
            await waitForBatchedUpdates();

            // Then the flow stops, and the saved form is not left loading, which would keep Next spinning even after a reload
            expect(result).toEqual({isReady: false});
            const form = await getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
            expect(form?.isLoading).toBe(false);
            expect(Object.values(form?.errorFields?.amount ?? {}).at(0)).toBe('Oops... something went wrong and your request could not be completed. Please try again later.');
        });

        it('drops a slower answer to a preview that a newer one replaced', async () => {
            // Given a backend that rounds the first preview it answers to 400 and the second to 750
            let answeredPreviewCount = 0;
            mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => {
                answeredPreviewCount += 1;
                return {jsonCode: CONST.JSON_CODE.SUCCESS, roundedAmount: answeredPreviewCount === 1 ? 400 : 750, isAboveMaximum: false, isEverythingEligible: false};
            });

            // Given a preview of 350 still waiting for its answer when the admin, who closed and reopened the pane, previews 700 instead
            mockFetch.pause?.();
            const firstPreview = previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 350);
            const secondPreview = previewExpensifyCardPartialSettlement(domainAccountID, CONST.COUNTRY.US, 700);
            await waitForBatchedUpdates();

            // When the answer to the first preview arrives before the answer to the second
            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then the first answer does not open the confirmation page, and the rounded amount shown is the one for the 700 asked for now
            await expect(firstPreview).resolves.toEqual({isReady: false});
            await expect(secondPreview).resolves.toEqual({isReady: true});
            await expect(getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW)).resolves.toEqual({
                settlementType: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL,
                domainAccountID,
                feedCountry: CONST.COUNTRY.US,
                requestedAmount: 700,
                roundedAmount: 750,
                isEverythingEligible: false,
            });
        });
    });
});
