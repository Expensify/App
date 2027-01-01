import Button from '@components/Button';
import FlatList from '@components/FlatList/FlatList';
import Image from '@components/Image';
import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useLocalReceiptThumbnail from '@hooks/useLocalReceiptThumbnail';
import usePrevious from '@hooks/usePrevious';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionDraftReceipts from '@hooks/useTransactionDraftReceipts';

import {isLocalFile} from '@libs/fileDownload/FileUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import {useReceiptPageCapture} from '@pages/iou/request/step/IOURequestStepScan/components/ReceiptPageCaptureContext';
import useReceiptPreviewsSizes from '@pages/iou/request/step/IOURequestStepScan/hooks/useReceiptPreviewsSizes';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Receipt} from '@src/types/onyx/Transaction';

import type {FlatList as FlatListType} from 'react-native';

import {Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import SubmitButtonShadow from './SubmitButtonShadow';

/** A draft receipt in rapid fire, which opens its own expense, or a page of the receipt that is getting more pages */
type PreviewReceipt = Pick<Receipt, 'source' | 'filename'> & {
    transactionID?: string;
};

/** How many previews mount per render batch while scrolling. */
const MAX_PREVIEWS_TO_RENDER_PER_BATCH = 2;

/** How far beyond the visible strip previews stay mounted, in screen lengths (the list's default is 21). */
const PREVIEWS_WINDOW_SIZE = 3;

type ReceiptPreviewItemProps = {
    /** The draft receipt or page to preview, or undefined for a placeholder slot */
    item: PreviewReceipt | undefined;

    /** Whether the scan screen is currently in landscape mode */
    isInLandscapeMode: boolean;
};

type ReceiptPreviewsProps = {
    /** Submit method */
    submit: () => void;

    /** If the receipts preview should be shown */
    isMultiScanEnabled: boolean;

    isCapturingPhoto?: boolean;

    /** Whether the component is rendered in landscape orientation */
    isInLandscapeMode?: boolean;
};

function ReceiptPreviewItem({item, isInLandscapeMode}: ReceiptPreviewItemProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const placeholderStyle = isInLandscapeMode ? styles.receiptPlaceholderLandscape : styles.receiptPlaceholder;
    const sourceUri = typeof item?.source === 'string' ? item.source : undefined;
    const transactionID = item?.transactionID;
    const isLocalReceipt = isLocalFile(sourceUri) && Str.isImage(item?.filename ?? '');
    const {thumbnailUri} = useLocalReceiptThumbnail(isLocalReceipt ? sourceUri : undefined, isLocalReceipt);

    if (!item || (isLocalReceipt && !thumbnailUri)) {
        return <View style={placeholderStyle} />;
    }

    const imageSource = isLocalReceipt ? thumbnailUri : item.source;
    const image = (
        // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop.
        <Image
            source={typeof imageSource === 'string' ? {uri: imageSource} : imageSource}
            style={[placeholderStyle, styles.overflowHidden]}
            loadingIconSize="small"
            loadingIndicatorStyles={styles.bgTransparent}
        />
    );

    // A page has no expense of its own to open, so it is only shown
    if (!transactionID) {
        return image;
    }

    return (
        <PressableWithFeedback
            accessible
            accessibilityLabel={translate('common.receipt')}
            accessibilityRole={CONST.ROLE.BUTTON}
            onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_RECEIPT_VIEW.getRoute(transactionID)))}
            sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.RECEIPT_PREVIEW_ITEM}
        >
            {image}
        </PressableWithFeedback>
    );
}

function ReceiptPreviews({submit, isMultiScanEnabled, isCapturingPhoto = false, isInLandscapeMode = false}: ReceiptPreviewsProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const isPreviewsVisible = useSharedValue(false);
    const {previewsSize, previewItemSize, initialReceiptsAmount} = useReceiptPreviewsSizes(isInLandscapeMode);

    const pageCapture = useReceiptPageCapture();
    const draftReceipts = useTransactionDraftReceipts();
    const optimisticTransactionsReceipts: PreviewReceipt[] = pageCapture?.pages ?? draftReceipts;
    const receipts = (() => {
        if (optimisticTransactionsReceipts.length >= initialReceiptsAmount) {
            return optimisticTransactionsReceipts;
        }
        const receiptsWithPlaceholders: Array<PreviewReceipt | undefined> = [...optimisticTransactionsReceipts];
        while (receiptsWithPlaceholders.length < initialReceiptsAmount) {
            receiptsWithPlaceholders.push(undefined);
        }
        return receiptsWithPlaceholders;
    })();
    const isScrollEnabled = optimisticTransactionsReceipts.length >= receipts.length;
    const flatListRef = useRef<FlatListType<PreviewReceipt | undefined>>(null);
    const receiptsPhotosLength = optimisticTransactionsReceipts.length;
    const previousReceiptsPhotosLength = usePrevious(receiptsPhotosLength);

    useEffect(() => {
        if (isMultiScanEnabled) {
            isPreviewsVisible.set(true);
        } else {
            isPreviewsVisible.set(false);
        }
    }, [isMultiScanEnabled, isPreviewsVisible]);

    useEffect(() => {
        const hasRemovedReceipt = receiptsPhotosLength < previousReceiptsPhotosLength;

        if (hasRemovedReceipt) {
            flatListRef.current?.scrollToOffset({offset: 0, animated: true});
        }
    }, [receiptsPhotosLength, previousReceiptsPhotosLength]);

    useEffect(() => {
        const shouldScrollToReceipt = receiptsPhotosLength && receiptsPhotosLength > previousReceiptsPhotosLength && receiptsPhotosLength > Math.floor(initialReceiptsAmount);
        if (!shouldScrollToReceipt) {
            return;
        }
        flatListRef.current?.scrollToIndex({index: receiptsPhotosLength - 1});
    }, [receiptsPhotosLength, previousReceiptsPhotosLength, initialReceiptsAmount]);

    const renderItem = ({item}: {item: PreviewReceipt | undefined}) => (
        <ReceiptPreviewItem
            item={item}
            isInLandscapeMode={isInLandscapeMode}
        />
    );

    const slideInStyle = useAnimatedStyle(() => {
        const sizeValue = withTiming(isPreviewsVisible.get() ? previewsSize : 0, {duration: 300});

        if (isInLandscapeMode) {
            return {width: sizeValue};
        }

        return {height: sizeValue};
    });

    return (
        <Animated.View style={slideInStyle}>
            <View style={isInLandscapeMode ? styles.pb4 : styles.pr4}>
                <FlatList
                    ref={flatListRef}
                    data={receipts}
                    horizontal={!isInLandscapeMode}
                    keyExtractor={(_, index) => index.toString()}
                    renderItem={renderItem}
                    getItemLayout={(data, index) => ({length: previewItemSize, offset: previewItemSize * index, index})}
                    // Each preview decodes a photo, so mount only what fits on screen plus a little scroll margin, a few at a time
                    initialNumToRender={Math.ceil(initialReceiptsAmount)}
                    maxToRenderPerBatch={MAX_PREVIEWS_TO_RENDER_PER_BATCH}
                    windowSize={PREVIEWS_WINDOW_SIZE}
                    style={isInLandscapeMode ? styles.ph2 : styles.pv2}
                    scrollEnabled={isScrollEnabled}
                    showsHorizontalScrollIndicator={false}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={
                        isInLandscapeMode ? [{paddingBottom: styles.singleAvatarXLarge.height}, styles.ph4] : [{paddingRight: styles.singleAvatarXLarge.width}, styles.pl4]
                    }
                />
                <SubmitButtonShadow isInLandscapeMode={isInLandscapeMode}>
                    <Button
                        size={CONST.BUTTON_SIZE.LARGE}
                        isDisabled={!optimisticTransactionsReceipts.length || isCapturingPhoto}
                        // Each photo blocks the arrow only while it is saved, so keep its look instead of dimming it on every shot
                        stayNormalOnDisable={!!optimisticTransactionsReceipts.length}
                        innerStyles={[styles.singleAvatarXLarge, styles.bgGreenSuccess]}
                        onPress={submit}
                        accessibilityLabel={translate('common.next')}
                        sentryLabel={pageCapture ? CONST.SENTRY_LABEL.IOU_REQUEST_STEP.RECEIPT_PAGES_SUBMIT_BUTTON : CONST.SENTRY_LABEL.IOU_REQUEST_STEP.RECEIPT_PREVIEW_SUBMIT_BUTTON}
                    >
                        <Button.Icon
                            src={icons.ArrowRight}
                            fill={theme.white}
                            hoverFill={theme.white}
                        />
                    </Button>
                </SubmitButtonShadow>
            </View>
        </Animated.View>
    );
}

export default ReceiptPreviews;
