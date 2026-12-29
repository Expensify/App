import {fireEvent, render, renderHook, screen, within} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import SubscriptCardFeedAvatar from '@components/Avatar/layouts/SubscriptCardFeedAvatar';
import Icon from '@components/Icon';
import Image from '@components/Image';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {useCompanyCardBankIcons, useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useThemeIllustrations from '@hooks/useThemeIllustrations';

import CONST from '@src/CONST';
import type {Icon as IconType} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {StyleSheet} from 'react-native';

const USER_ICON: IconType = {id: 1, name: 'Alice', source: 'https://example.com/alice.png', type: CONST.ICON_TYPE_AVATAR};

// Stand in for the avatar image, whose own rendering is covered elsewhere, so only the subscript layout is under test.
jest.mock('@components/Avatar/AvatarFromIcon', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- require() returns an untyped module object
    const {View} = require('react-native');
    return ({testID}: {testID: string}) => <View testID={testID} />;
});

describe('SubscriptCardFeedAvatar', () => {
    it('should show the card-feed icon in the subscript slot instead of a secondary avatar', () => {
        // Given a cardholder whose card comes from a Visa feed
        const {result} = renderHook(() => useCompanyCardFeedIcons());
        // When the avatar renders with that card feed
        render(
            <SubscriptCardFeedAvatar
                primaryAvatar={USER_ICON}
                cardFeed={CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}
                size={CONST.AVATAR_SIZE.DEFAULT}
            />,
        );

        // Then the cardholder keeps the main avatar and the subscript shows where the card comes from, so no workspace avatar competes with the card icon.
        // The card icon is decorative and hidden from screen readers, so its query has to include hidden elements.
        expect(screen.getByTestId('Avatar-Subscript')).toBeOnTheScreen();
        expect(screen.getByTestId('Avatar-Subscript-MainAvatar')).toBeOnTheScreen();
        expect(screen.getByTestId('Avatar-Subscript-CardIcon', {includeHiddenElements: true})).toBeOnTheScreen();
        expect(screen.queryByTestId('Avatar-Subscript-SecondaryAvatar')).not.toBeOnTheScreen();
        expect(screen.UNSAFE_queryByType(Image)).toBeNull();
        expect(screen.UNSAFE_getByType(Icon).props.src).toEqual(result.current.VisaCompanyCardDetailLarge);
    });

    it.each([
        {cardFeed: 'plaid.ins_123', institutionID: 'ins_123', width: 20, height: 13, logoSize: 10, spinnerSize: 10},
        {cardFeed: 'plaid.ins_456#11111111', institutionID: 'ins_456', width: 14, height: 9, logoSize: 7, spinnerSize: 9},
    ])('shows the institution logo on the $width×$height card frame for $cardFeed', ({cardFeed, institutionID, width, height, logoSize, spinnerSize}) => {
        // Given a Plaid card badge in either the compact or wide company-cards table
        const {result} = renderHook(() => useCompanyCardBankIcons());
        render(
            <SubscriptCardFeedAvatar
                primaryAvatar={USER_ICON}
                cardFeed={cardFeed}
                cardFeedIconSize={{width, height}}
                size={CONST.AVATAR_SIZE.DEFAULT}
            />,
            {wrapper: OnyxListItemProvider},
        );
        const badge = within(screen.getByTestId('Avatar-Subscript-CardIcon'));
        const image = badge.UNSAFE_getByType(Image);
        expect(image.props.source).toEqual({uri: `${CONST.COMPANY_CARD_PLAID}${institutionID}.png`});
        expect(StyleSheet.flatten(image.props.style)).toEqual(expect.objectContaining({width: logoSize, height: logoSize, top: 1, right: 1}));
        expect(badge.UNSAFE_getByType(ActivityIndicator).props.size).toBe(spinnerSize);

        // When the institution image finishes loading
        fireEvent(image, 'loadEnd');

        // Then the bank logo stays inset on the existing card frame without a spinner
        const frame = badge.UNSAFE_getByType(Icon);
        expect(frame.props.src).toEqual(result.current.PlaidCompanyCardDetail);
        expect(frame.props.width).toBe(width);
        expect(frame.props.height).toBe(height);
        expect(badge.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(StyleSheet.flatten(badge.UNSAFE_getByType(Image).props.style)).toEqual(expect.objectContaining({width: logoSize, height: logoSize, top: 1, right: 1}));
    });

    it('falls back to the generic card at the badge size when the institution image fails', () => {
        // Given a Plaid badge with an institution logo that cannot be loaded
        const {result} = renderHook(() => useThemeIllustrations());
        render(
            <SubscriptCardFeedAvatar
                primaryAvatar={USER_ICON}
                cardFeed="plaid.ins_123"
                cardFeedIconSize={{width: 14, height: 9}}
                size={CONST.AVATAR_SIZE.DEFAULT}
            />,
            {wrapper: OnyxListItemProvider},
        );
        const badge = within(screen.getByTestId('Avatar-Subscript-CardIcon'));

        // When the image reports a load error
        fireEvent(badge.UNSAFE_getByType(Image), 'error');

        // Then the generic card replaces the failed logo without changing the badge dimensions
        expect(badge.UNSAFE_queryByType(Image)).toBeNull();
        expect(badge.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        const fallback = badge.UNSAFE_getByType(Icon);
        expect(fallback.props.src).toEqual(result.current.GenericCompanyCardLarge);
        expect(fallback.props.width).toBe(14);
        expect(fallback.props.height).toBe(9);
    });
});
