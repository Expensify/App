import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {getRilletSettlementStreamFeedbackKey, getRilletSettlementStreamKey} from '@libs/RilletUtils';

import {getAccountingIntegrationData} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {Policy} from '@src/types/onyx';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = 'policy123';

const EXISTING_CONNECTIONS = {sageIntacct: false, qbd: false, certinia: false, rillet: false, dualEntry: false, campfire: false};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub intentionally returns only the key.
const mockTranslate: LocaleContextProps['translate'] = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => path;

describe('Rillet Advanced row', () => {
    it('subscribes to GBP and EUR settlement stream feedback keys', () => {
        // Given a workspace connected to Rillet
        const policy = createMock<Policy>({id: POLICY_ID, outputCurrency: CONST.CURRENCY.GBP});

        // When the Connections page reads which settings the Rillet Advanced row covers
        const integrationData = getAccountingIntegrationData(CONST.POLICY.CONNECTIONS.NAME.RILLET, POLICY_ID, mockTranslate, EXISTING_CONNECTIONS, {policy});

        // Then all four UK/EU settlement stream feedback keys are included so failed or pending stream updates show on the Advanced row
        expect(integrationData?.subscribedAdvancedSettings).toEqual(
            expect.arrayContaining([
                getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.GBP), CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED),
                getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.GBP), CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.EUR), CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED),
                getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.EUR), CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
            ]),
        );
    });
});
