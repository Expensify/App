import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import {resolveFraudAlert} from '@src/libs/actions/Card';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {WRITE_COMMANDS} from '@src/libs/API/types';
import {getOriginalMessage} from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const cardID = 1;
const reportID = '111';
const reportActionID = '222';
const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
const previousPossibleFraud = {fraudAlertReportID: Number(reportID)};

OnyxUpdateManager();
describe('actions/Card resolveFraudAlert', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        // Errors are stored already translated, so the English strings have to be loaded for the assertions below
        return IntlStore.load(CONST.LOCALES.EN);
    });

    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeEach(() => {
        jest.clearAllMocks();
        mockFetch.succeed();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('rolls back the fraud alert and shows the cooldown message when clearing it is blocked', async () => {
        // Given a fraud alert the cardholder is trying to clear, with the backend blocking high-risk actions during a cooldown
        mockFetch.mockAPICommand(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, () => ({
            jsonCode: CONST.JSON_CODE.FORBIDDEN,
            message: '403 High risk actions are paused',
            onyxData: [],
        }));
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[cardID]: {cardID, nameValuePairs: {possibleFraud: previousPossibleFraud}}});
        await waitForBatchedUpdates();

        // When the cardholder confirms the charge is theirs
        resolveFraudAlert(cardID, false, reportID, reportActionID, previousPossibleFraud);
        await waitForBatchedUpdates();

        // Then the alert shows the localized cooldown guidance with a Concierge link, its optimistic resolution is rolled back, and the card's possible fraud is restored
        const reportActions = await getOnyxValue(reportActionsKey);
        expect(Object.values(reportActions?.[reportActionID]?.errors ?? {})).toEqual([expect.stringContaining('<concierge-link>')]);
        expect(getOriginalMessage(reportActions?.[reportActionID])).not.toHaveProperty('resolution');
        expect(reportActions?.[reportActionID]?.pendingAction).toBeUndefined();
        const cardList = await getOnyxValue(ONYXKEYS.CARD_LIST);
        expect(cardList?.[cardID]?.nameValuePairs?.possibleFraud).toEqual(previousPossibleFraud);
    });

    it('keeps the generic error when clearing is rejected for another reason', async () => {
        // Given a fraud alert clear attempt rejected for a reason other than the cooldown
        mockFetch.mockAPICommand(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, () => ({
            jsonCode: CONST.JSON_CODE.FORBIDDEN,
            message: '403 Forbidden',
            onyxData: [],
        }));

        // When the cardholder confirms the charge is theirs
        resolveFraudAlert(cardID, false, reportID, reportActionID, previousPossibleFraud);
        await waitForBatchedUpdates();

        // Then the report action keeps the generic error instead of the cooldown guidance
        const reportActions = await getOnyxValue(reportActionsKey);
        expect(Object.values(reportActions?.[reportActionID]?.errors ?? {})).toEqual([TestHelper.translateLocal('common.genericErrorMessage')]);
    });

    it('resolves the alert as fraud and clears any previous cooldown error when the cardholder reports fraud', async () => {
        // Given a cardholder whose previous attempt to clear the alert failed with the cooldown error
        mockFetch.mockAPICommand(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, () => ({
            jsonCode: CONST.JSON_CODE.FORBIDDEN,
            message: '403 High risk actions are paused',
            onyxData: [],
        }));
        resolveFraudAlert(cardID, false, reportID, reportActionID, previousPossibleFraud);
        await waitForBatchedUpdates();

        // When the cardholder then reports the charge as fraud
        mockFetch.mockAPICommand(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, () => ({}));
        resolveFraudAlert(cardID, true, reportID, reportActionID, previousPossibleFraud);
        await waitForBatchedUpdates();

        // Then the alert records the fraud resolution, clears the stale cooldown error and pending state, and leaves the card's possible fraud cleared
        const reportActions = await getOnyxValue(reportActionsKey);
        expect(getOriginalMessage(reportActions?.[reportActionID])).toHaveProperty('resolution', CONST.CARD_FRAUD_ALERT_RESOLUTION.FRAUD);
        expect(reportActions?.[reportActionID]?.errors).toBeUndefined();
        expect(reportActions?.[reportActionID]?.pendingAction).toBeUndefined();
        const cardList = await getOnyxValue(ONYXKEYS.CARD_LIST);
        expect(cardList?.[cardID]?.nameValuePairs?.possibleFraud).toBeUndefined();
    });
});
