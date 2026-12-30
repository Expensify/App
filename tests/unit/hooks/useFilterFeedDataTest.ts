import {act, renderHook} from '@testing-library/react-native';

import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';

import useFilterFeedData from '@src/components/Search/hooks/useFilterFeedData';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize');
jest.mock('@hooks/useFeedKeysWithAssignedCards');

const mockUseLocalize = jest.mocked(useLocalize);
const mockUseFeedKeysWithAssignedCards = jest.mocked(useFeedKeysWithAssignedCards);

describe('useFilterFeedData', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockUseLocalize.mockReturnValue(
            createMock<ReturnType<typeof useLocalize>>({
                translate: <TPath extends TranslationPaths>(path: TPath, ...[,]: TranslationParameters<TPath>) => String(path),
                localeCompare: (a: string, b: string) => a.localeCompare(b),
            }),
        );
        mockUseFeedKeysWithAssignedCards.mockReturnValue({});

        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should return empty values when no data is available', async () => {
        const {result} = renderHook(() => useFilterFeedData(undefined));

        expect(result.current.feedOptions).toEqual([]);
        expect(result.current.feedValue).toEqual([]);
    });

    it('should return feed options when feeds are available in Onyx', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`, {
            settings: {
                companyCards: {
                    vcf: {},
                },
            },
        });

        const {result} = renderHook(() => useFilterFeedData(undefined));

        // Expected feed id is fundID_feed
        expect(result.current.feedOptions).toHaveLength(1);
        expect(result.current.feedOptions.at(0)?.value).toBe('123_vcf');
        expect(result.current.feedValue).toHaveLength(0);
    });

    it('should return selected feed value when filter form has values', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`, {
            settings: {
                companyCards: {
                    vcf: {},
                },
            },
        });

        const {result} = renderHook(() => useFilterFeedData(['123_vcf']));

        expect(result.current.feedOptions).toHaveLength(1);
        expect(result.current.feedOptions.at(0)?.value).toBe('123_vcf');
        expect(result.current.feedValue).toHaveLength(1);
        expect(result.current.feedValue.at(0)?.value).toBe('123_vcf');
    });

    it('should update when Onyx data changes', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`, {
            settings: {
                companyCards: {
                    vcf: {},
                },
            },
        });

        const {result} = renderHook(() => useFilterFeedData(undefined));

        expect(result.current.feedOptions).toHaveLength(1);
        expect(result.current.feedOptions.at(0)?.value).toBe('123_vcf');

        // Add another feed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}456`, {
                settings: {
                    companyCards: {
                        cdf: {},
                    },
                },
            });
        });

        expect(result.current.feedOptions).toHaveLength(2);
        const values = result.current.feedOptions.map((o) => o.value);
        expect(values.at(0)).toBe('456_cdf');
        expect(values.at(1)).toBe('123_vcf');
    });

    it('should include Expensify Card feeds from allCards', async () => {
        // Given an Expensify Card in the user's card list
        await Onyx.merge(ONYXKEYS.CARD_LIST, {
            card1: {
                cardID: 1,
                bank: 'Expensify Card',
                fundID: '999',
            },
        });

        // When the feed options are built
        const {result} = renderHook(() => useFilterFeedData(undefined));

        // Then the card's feed is offered, since the merged card list is read live from the card list and workspace feeds
        expect(result.current.feedOptions).toHaveLength(1);
        expect(result.current.feedOptions.at(0)?.value).toBe('999_Expensify Card');
    });

    it('offers a readable Expensify Card feed whose cards are missing from the initial result', async () => {
        // Given Search sent a feed count without any individual cards for the feed
        const feedID = '999_Expensify Card';
        await Onyx.set(ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED, {[feedID]: 60});

        // When opening the Feed filter on the default feed
        const {result} = renderHook(() => useFilterFeedData([feedID]));

        // Then the feed is both available and selected
        expect(result.current.feedOptions.map(({value}) => value)).toEqual([feedID]);
        expect(result.current.feedValue.map(({value}) => value)).toEqual([feedID]);
    });
});
