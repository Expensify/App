import {fireEvent, render, screen} from '@testing-library/react-native';

import CardFeedIcon from '@components/CardFeedIcon';
import Icon from '@components/Icon';
import Image from '@components/Image';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import CardIconSkeleton from '@components/Skeletons/CardIconSkeleton';

import React from 'react';
import {StyleSheet} from 'react-native';

describe('CardFeedIcon', () => {
    it.each([
        {width: 28, height: 18},
        {width: 40, height: 26},
    ])('preserves the standalone Plaid preset with $width×$height table dimensions', ({width, height}) => {
        // Given an unassigned Plaid card in either company-cards table layout
        render(
            <CardFeedIcon
                selectedFeed="plaid.ins_123"
                iconProps={{width, height}}
                useSkeleton
            />,
            {wrapper: OnyxListItemProvider},
        );
        expect(screen.UNSAFE_getByType(CardIconSkeleton).props).toEqual(expect.objectContaining({width: 40, height: 26}));

        // When the institution logo finishes loading
        fireEvent(screen.UNSAFE_getByType(Image), 'loadEnd');

        // Then the existing card frame contains the full-sized, inset bank logo
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(expect.objectContaining({width: 40, height: 26}));
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(Image).props.style)).toEqual(expect.objectContaining({width: 18, height: 18, top: 4, right: 4}));
        expect(screen.UNSAFE_queryByType(CardIconSkeleton)).toBeNull();
    });

    it('preserves the standalone Plaid preset when the institution logo fails', () => {
        // Given a wide-table Plaid card whose logo cannot load
        render(
            <CardFeedIcon
                selectedFeed="plaid.ins_123"
                iconProps={{width: 28, height: 18}}
            />,
            {wrapper: OnyxListItemProvider},
        );

        // When the image reports a load error
        fireEvent(screen.UNSAFE_getByType(Image), 'error');

        // Then the fallback keeps the same standalone card dimensions
        expect(screen.UNSAFE_queryByType(Image)).toBeNull();
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(expect.objectContaining({width: 40, height: 26}));
    });
});
