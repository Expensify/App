/**
 * Places the receipt page navigator on the photo's bottom-left corner. It measures the photo and fits it to the viewer like `contain`.
 */
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import getDeviceOrientationAwareImageSize from '@libs/cropOrRotateImage/getDeviceOrientationAwareImageSize';

import type {Dimensions} from '@src/types/utils/Layout';

import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import ImageSize from 'react-native-image-size';

import ReceiptPageNavigator from './ReceiptPageNavigator';

type ReceiptPageNavigatorOverlayProps = {
    /** Local URI of the page shown, used to find where the photo sits in the viewer */
    imageUri: string | undefined;

    /** The 1-indexed page currently shown */
    page: number;

    /** Total number of pages in the receipt */
    pageCount: number;

    /** Whether the page is still being saved, which keeps both buttons disabled */
    isLoading: boolean;

    /** Called with the 1-indexed page to show */
    onChangePage: (page: number) => void;
};

type ImageSizeForUri = Dimensions & {uri: string};

function ReceiptPageNavigatorOverlay({imageUri, page, pageCount, isLoading, onChangePage}: ReceiptPageNavigatorOverlayProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [areaSize, setAreaSize] = useState<Dimensions>();
    const [imageSize, setImageSize] = useState<ImageSizeForUri>();

    useEffect(() => {
        if (!imageUri) {
            return;
        }
        let isCurrent = true;
        ImageSize.getSize(imageUri)
            .then((size) => {
                if (!isCurrent) {
                    return;
                }
                const {imageWidth, imageHeight} = getDeviceOrientationAwareImageSize({imageSize: size});
                setImageSize({uri: imageUri, width: imageWidth, height: imageHeight});
            })
            // Without the size the navigator stays on the corner of the viewer area
            .catch(() => {});
        return () => {
            isCurrent = false;
        };
    }, [imageUri]);

    let photoInset = {horizontal: 0, vertical: 0};
    if (areaSize?.width && areaSize.height && imageSize?.uri === imageUri && imageSize?.width && imageSize.height) {
        const scale = Math.min(areaSize.width / imageSize.width, areaSize.height / imageSize.height);
        photoInset = {horizontal: (areaSize.width - imageSize.width * scale) / 2, vertical: (areaSize.height - imageSize.height * scale) / 2};
    }

    return (
        <View
            style={[StyleSheet.absoluteFill, styles.mv5, styles.mh2, styles.pointerEventsBoxNone]}
            onLayout={(event) => setAreaSize({width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height})}
        >
            <View
                style={[
                    StyleSheet.absoluteFill,
                    styles.pointerEventsBoxNone,
                    {left: photoInset.horizontal, right: photoInset.horizontal, top: photoInset.vertical, bottom: photoInset.vertical},
                ]}
            >
                <ReceiptPageNavigator
                    page={page}
                    pageCount={pageCount}
                    isLoading={isLoading}
                    onChangePage={onChangePage}
                    // Photos aren't pages of a document, so they are counted without "Page"
                    getLabel={(current) => translate('common.currentOfTotal', {current, total: pageCount})}
                />
            </View>
        </View>
    );
}

export default ReceiptPageNavigatorOverlay;
