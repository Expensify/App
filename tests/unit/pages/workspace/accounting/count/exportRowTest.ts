import type {LocaleContextProps} from '@components/LocaleContextProvider';

import getAccountingExportRoute from '@libs/Navigation/helpers/getAccountingExportRoute';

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

function getCountIntegrationData(policy: Policy = createMock<Policy>({id: POLICY_ID}), cardOptions: CardOptions = {}) {
    return getAccountingIntegrationData(CONST.POLICY.CONNECTIONS.NAME.COUNT, POLICY_ID, mockTranslate, EXISTING_CONNECTIONS, {policy, ...cardOptions});
}

/** A company card feed with one card, whose own COUNT account is being saved */
function getCardFeedWithPendingCardAccount(): CardOptions {
    const card = createMock<Card>({
        cardID: CARD_ID,
        bank: FEED,
        fundID: String(DOMAIN_ID),
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        nameValuePairs: {
            [CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT]: 'count-account-1',
            pendingFields: {[CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        },
    });
    return {
        cardFeeds: {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_ID})},
        cardList: {[FEED_WITH_DOMAIN_ID]: {[String(CARD_ID)]: card}},
    };
}

describe('COUNT Export row', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('opens the COUNT Export page', () => {
        // Given a workspace connected to COUNT
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const integrationData = getCountIntegrationData();

        // When the admin presses the Export row on the Connections page
        integrationData?.onExportPagePress();

        // Then the Export page opens, so the row is no longer a dead end
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(POLICY_ID));
    });

    it('covers every setting on the Export page', () => {
        // Given a workspace connected to COUNT
        // When the Connections page reads which settings the Export row covers
        const integrationData = getCountIntegrationData();

        // Then each setting with a picker is covered, so a pending change or a failed update on any of them shows on the Export row
        expect(integrationData?.subscribedExportSettings).toEqual([
            CONST.COUNT_CONFIG.EXPORTER,
            CONST.COUNT_CONFIG.EXPORT_DATE,
            CONST.COUNT_CONFIG.DEFAULT_VENDORID,
            CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID,
            CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
        ]);
    });

    it("covers each card feed's account and each card's own account", () => {
        // Given a workspace with a company card feed, and a card on it whose own COUNT account is still saving
        // When the Connections page reads which settings the Export row covers
        const integrationData = getCountIntegrationData(undefined, getCardFeedWithPendingCardAccount());

        // Then the feed's account is covered, and the card's pending account shows on the Export row too, because both are set from the Export page
        expect(integrationData?.subscribedExportSettings).toContain(`${CONST.COUNT_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${FEED}`);
        expect(integrationData?.externalSubscribedExportSettingsPendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    });

    it('covers a bank feed toggle that is saving, so the Export row shows it as pending', () => {
        // Given a workspace where the admin just turned on the bank feed toggle of one card feed
        const feedbackKey = `${CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX}${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}`;
        const policy = createMock<Policy>({id: POLICY_ID, connections: {count: {config: {pendingFields: {[feedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}}}});

        // When the Connections page reads which settings the Export row covers
        const integrationData = getCountIntegrationData(policy);

        // Then the toggle is covered, so its pending state and any error show on the Export row
        expect(integrationData?.subscribedExportSettings).toContain(feedbackKey);
    });

    it('sends links to the COUNT export settings to the COUNT Export page', () => {
        // Given a link to the export settings of a workspace connected to COUNT, like the one in a failed export message
        // When the link's destination is resolved
        const route = getAccountingExportRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.COUNT);

        // Then it opens the COUNT Export page instead of the generic Accounting page
        expect(route).toBe(ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(POLICY_ID));
    });
});
