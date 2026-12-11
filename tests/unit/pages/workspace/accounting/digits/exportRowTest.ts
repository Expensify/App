import type {LocaleContextProps} from '@components/LocaleContextProvider';

import Navigation from '@navigation/Navigation';

import {getAccountingIntegrationData} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = 'policy123';
const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_ID = 9001;
const FEED_WITH_DOMAIN_ID = `${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}` as const;
const CARD_ID = 2002;

type CardOptions = Pick<NonNullable<Parameters<typeof getAccountingIntegrationData>[4]>, 'cardFeeds' | 'cardList'>;

const EXISTING_CONNECTIONS = {sageIntacct: false, qbd: false, certinia: false, rillet: false, dualEntry: false, campfire: false};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub intentionally returns only the key.
const mockTranslate: LocaleContextProps['translate'] = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => path;

function getDigitsIntegrationData(options: CardOptions = {}) {
    const policy = createMock<Policy>({id: POLICY_ID, outputCurrency: CONST.CURRENCY.USD});
    return getAccountingIntegrationData(CONST.POLICY.CONNECTIONS.NAME.DIGITS, POLICY_ID, mockTranslate, EXISTING_CONNECTIONS, {policy, ...options});
}

/** A company card feed with one card, whose own Digits account is being saved */
function getCardFeedWithPendingCardAccount(): CardOptions {
    const card = createMock<Card>({
        cardID: CARD_ID,
        bank: FEED,
        fundID: String(DOMAIN_ID),
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        nameValuePairs: {
            [CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT]: 'digits-account-1',
            pendingFields: {[CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        },
    });
    return {
        cardFeeds: {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_ID})},
        cardList: {[FEED_WITH_DOMAIN_ID]: {[String(CARD_ID)]: card}},
    };
}

describe('Digits Export row', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('opens the Digits Export page', () => {
        // Given a workspace connected to Digits
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const integrationData = getDigitsIntegrationData();

        // When the admin presses the Export row on the Connections page
        integrationData?.onExportPagePress();

        // Then the Export page opens
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_DIGITS_EXPORT.getRoute(POLICY_ID));
    });

    it('covers every setting on the Export page', () => {
        // Given a workspace connected to Digits
        // When the Connections page reads which settings the Export row covers
        const integrationData = getDigitsIntegrationData();

        // Then each setting the Export page saves is covered, so a pending change or a failed update on any of them shows on the Export row
        expect(integrationData?.subscribedExportSettings).toEqual([
            CONST.DIGITS_CONFIG.EXPORTER,
            CONST.DIGITS_CONFIG.EXPORT_DATE,
            CONST.DIGITS_CONFIG.REIMBURSABLE,
            CONST.DIGITS_CONFIG.NON_REIMBURSABLE,
            CONST.DIGITS_CONFIG.DEFAULT_VENDORID,
            CONST.DIGITS_CONFIG.CREDIT_CARD_ACCOUNT_ID,
            CONST.DIGITS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
        ]);
    });

    it("covers each card feed's account and each card's own account", () => {
        // Given a workspace with a company card feed, and a card on it whose own Digits account is still saving
        // When the Connections page reads which settings the Export row covers
        const integrationData = getDigitsIntegrationData(getCardFeedWithPendingCardAccount());

        // Then the feed's account is covered, and the card's pending account shows on the Export row too, because both are set from the Export page
        expect(integrationData?.subscribedExportSettings).toContain(`${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${FEED}`);
        expect(integrationData?.externalSubscribedExportSettingsPendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    });
});
