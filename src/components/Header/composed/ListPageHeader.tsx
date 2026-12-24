/**
 * The header of a list page whose rows can be selected. It is HeaderCentralPane with what every such page used to add
 * by hand: the "Select multiple" title while the page is in selection mode on a narrow layout, and the page's buttons
 * moved to their own line below the header when the header is too narrow for them.
 */
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';
import {View} from 'react-native';

import HeaderCentralPane from './HeaderCentralPane';

type ListPageHeaderProps = Partial<ChildrenProps> & {
    /** The page's title, shown when the page is not in selection mode */
    title: string;

    /** Whether the page is in selection mode on a narrow layout, from useListSelectionMode */
    isSelectingOnNarrowLayout: boolean;

    onBackButtonPress: () => void;
};

function ListPageHeader({title, isSelectingOnNarrowLayout, onBackButtonPress, children}: ListPageHeaderProps) {
    const {translate} = useLocalize();
    const {pageGutter} = useLayoutSpacing();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    return (
        <>
            <HeaderCentralPane
                title={isSelectingOnNarrowLayout ? translate('common.selectMultiple') : title}
                isHeadline={!isSelectingOnNarrowLayout}
                onBackButtonPress={onBackButtonPress}
            >
                {!shouldDisplayButtonsInSeparateLine && children}
            </HeaderCentralPane>
            {shouldDisplayButtonsInSeparateLine && !!children && <View style={pageGutter}>{children}</View>}
        </>
    );
}

export default ListPageHeader;
export type {ListPageHeaderProps};
