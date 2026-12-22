/**
 * Swipes between the pages of a receipt taken over several photos. It reuses the attachment viewer's pager, so a
 * zoomed-in page pans instead of swiping and every page opens at its default zoom.
 */
import AttachmentCarouselPager from '@components/Attachments/AttachmentCarousel/Pager';
import type {AttachmentCarouselPagerHandle} from '@components/Attachments/AttachmentCarousel/Pager';
import type {Attachment} from '@components/Attachments/types';

import useReceiptUpgradeCounts from '@hooks/useReceiptUpgradeCounts';
import useThemeStyles from '@hooks/useThemeStyles';

import ReceiptStorage from '@libs/ReceiptStorage';
import {addUpgradeFragment} from '@libs/ReceiptStorage/receiptUpgrades';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type ReceiptPagePagerProps from './types';

function ReceiptPagePager({pages, page, isLoading, onChangePage, transactionID}: ReceiptPagePagerProps) {
    const styles = useThemeStyles();
    const pagerRef = useRef<AttachmentCarouselPagerHandle>(null);
    const pageIndex = page - 1;
    const pagerPageIndex = useRef(pageIndex);

    const sources = pages.map((receiptPage) => ReceiptStorage.resolve(receiptPage.source) ?? receiptPage.source);
    const upgradeCounts = useReceiptUpgradeCounts(sources);
    const items: Attachment[] = sources.map((source, index) => ({source: addUpgradeFragment(source, upgradeCounts.at(index) ?? 0), transactionID}));

    // The page arrows change the page without a swipe, so the native pager is moved to match
    useEffect(() => {
        if (pagerPageIndex.current === pageIndex) {
            return;
        }
        pagerPageIndex.current = pageIndex;
        pagerRef.current?.setPage(pageIndex);
    }, [pageIndex]);

    // The viewer centers its content, which would shrink the pager to no width
    return (
        <View style={[styles.flex1, styles.w100]}>
            <AttachmentCarouselPager
                ref={pagerRef}
                items={items}
                activeAttachmentID={items.at(pageIndex)?.source ?? ''}
                initialPage={pageIndex}
                isSwipeEnabled={!isLoading}
                onPageSelected={(event) => {
                    pagerPageIndex.current = event.nativeEvent.position;
                    onChangePage(event.nativeEvent.position + 1);
                }}
            />
        </View>
    );
}

export default ReceiptPagePager;
