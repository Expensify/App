import {renderHook} from '@testing-library/react-native';

import useVisibleCompanyCardFeeds from '@hooks/useVisibleCompanyCardFeeds';

import {getVisibleCompanyCardFeedsForSelector} from '@libs/CardFeedUtils';
import type {CardFeedForDisplay} from '@libs/CardFeedUtils';

import CONST from '@src/CONST';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type {OnyxStateView, UseOnyxStateSelector} from 'react-native-onyx';

import createMock from '../../utils/createMock';

const mockReadState = jest.fn(() => undefined);
const mockState = new Proxy(createMock<OnyxStateView>({}), {get: mockReadState});
jest.mock('@hooks/useOnyxState', () => (select: UseOnyxStateSelector<unknown>) => select(mockState));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 777}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/CardFeedUtils', () => ({getVisibleCompanyCardFeedsForSelector: jest.fn()}));

const visibleFeeds: Array<CardFeedForDisplay<CompanyCardFeedWithNumber>> = [{id: '123_ccupload', fundID: '123', feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CSV, name: 'CSV'}];

describe('useVisibleCompanyCardFeeds', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getVisibleCompanyCardFeedsForSelector).mockReturnValue(visibleFeeds);
    });

    it('subscribes only while enabled and keeps a boolean result inside the subscription', () => {
        // Given a disabled consumer with a scalar projection
        const {result, rerender} = renderHook(({enabled}) => useVisibleCompanyCardFeeds((feeds) => feeds.length > 0, enabled), {initialProps: {enabled: false}});
        expect(result.current).toBe(false);
        expect(mockReadState).not.toHaveBeenCalled();
        expect(getVisibleCompanyCardFeedsForSelector).not.toHaveBeenCalled();

        // When the consumer enables visibility tracking
        rerender({enabled: true});

        // Then it reads the visibility collections and returns only the requested scalar
        expect(result.current).toBe(true);
        expect(mockReadState).toHaveBeenCalled();
        expect(getVisibleCompanyCardFeedsForSelector).toHaveBeenCalledTimes(1);
        mockReadState.mockClear();
        jest.mocked(getVisibleCompanyCardFeedsForSelector).mockClear();
        rerender({enabled: false});
        expect(result.current).toBe(false);
        expect(mockReadState).not.toHaveBeenCalled();
        expect(getVisibleCompanyCardFeedsForSelector).not.toHaveBeenCalled();
    });

    it('supports feed lookup and full selector-list projections from the same source', () => {
        // Given the same visible feeds used for verification and selector rows
        const {result} = renderHook(() => ({
            feed: useVisibleCompanyCardFeeds((feeds) => feeds.find((item) => item.id === '123_ccupload')),
            feeds: useVisibleCompanyCardFeeds((feeds) => feeds),
        }));

        // When consumers choose their result shapes
        const {feed, feeds} = result.current;

        // Then lookup and row building observe identical feed data
        expect(feed).toEqual(visibleFeeds.at(0));
        expect(feeds).toEqual(visibleFeeds);
    });
});
