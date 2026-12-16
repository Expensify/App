import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {receiptSliceSelector} from '@components/MoneyRequestConfirmationList/sections/selectors';
import useTransactionSelector from '@components/MoneyRequestConfirmationList/sections/useTransactionSelector';
import AddReceiptPageButton from '@components/MoneyRequestConfirmationListFooter/AddReceiptPageButton';
import ConfirmationReceiptThumbnail from '@components/MoneyRequestConfirmationListFooter/ConfirmationReceiptThumbnail';
import useCompactReceiptDimensions from '@components/MoneyRequestConfirmationListFooter/hooks/useCompactReceiptDimensions';
import useReceiptThumbnailSource from '@components/MoneyRequestConfirmationListFooter/hooks/useReceiptThumbnailSource';
import shouldShowDistanceMap from '@components/MoneyRequestConfirmationListFooter/shouldShowDistanceMap';
import ReceiptEmptyState from '@components/ReceiptEmptyState';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {shouldShowReceiptEmptyState} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isMapBasedDistanceRequest} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type ReceiptSectionProps = {
    /** Active policy (used to decide whether the receipt empty state should render) */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Whether the receipt can be replaced */
    isReceiptEditable?: boolean;

    shouldDisplayReceipt: boolean;

    /** Whether the receipt is currently being stitched */
    isLoadingReceipt?: boolean;

    /** Path of the receipt asset (URL or local) */
    receiptPath?: string | number;

    /** Filename of the receipt asset */
    receiptFilename?: string;

    /** Whether optional fields are expanded (drives compact-mode dimensions) */
    showMoreFields?: boolean;

    /** Callback when the receipt PDF fails to load */
    onPDFLoadError?: () => void;

    /** Callback when the receipt PDF requires a password */
    onPDFPassword?: () => void;

    /**
     * Hides the full-width "Add receipt" empty state, leaving the section to render only an attached receipt. The
     * manual form offers the same action from a compact button beside the amount field instead.
     */
    shouldHideEmptyState?: boolean;
};

function ReceiptSection({
    policy,
    shouldDisplayReceipt,
    receiptPath = '',
    receiptFilename = '',
    onPDFLoadError,
    onPDFPassword,
    showMoreFields = false,
    isReceiptEditable = false,
    isLoadingReceipt = false,
    shouldHideEmptyState = false,
}: ReceiptSectionProps) {
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const isInLandscapeMode = useIsInLandscapeMode();
    const {action, iouType, transactionID, reportID, isReadOnly, isPerDiemRequest, isDistanceRequest, isManualDistanceRequest, isOdometerDistanceRequest, isScanRequest} =
        useConfirmationFields();
    const transaction = useTransactionSelector(transactionID, receiptSliceSelector);

    const receiptSource = useReceiptThumbnailSource({transaction, receiptPath, receiptFilename});

    const horizontalMargin = typeof styles.moneyRequestImage.marginHorizontal === 'number' ? styles.moneyRequestImage.marginHorizontal : 0;
    const compact = useCompactReceiptDimensions({
        showMoreFields,
        isScan: isScanRequest,
        isInLandscapeMode,
        windowWidth,
        horizontalMargin,
    });

    // When a GPS distance map is visible, the receipt is hidden (unless manual/odometer).
    const shouldShowMap = shouldShowDistanceMap({transaction, isDistanceRequest, isManualDistanceRequest, isOdometerDistanceRequest, iouType, isReadOnly});
    const shouldShowReceiptArea = !shouldShowMap || isManualDistanceRequest || isOdometerDistanceRequest;

    if (!shouldShowReceiptArea) {
        return null;
    }

    if (receiptSource.hasReceiptImageOrThumbnail || isLoadingReceipt) {
        return (
            <ConfirmationReceiptThumbnail
                transactionID={transactionID}
                reportID={reportID}
                action={action}
                iouType={iouType}
                isReceiptEditable={isReceiptEditable}
                shouldDisplayReceipt={shouldDisplayReceipt}
                isLoadingReceipt={isLoadingReceipt}
                isCompactMode={compact.isCompactMode}
                isLocalFile={receiptSource.isLocalFile}
                isThumbnail={receiptSource.isThumbnail}
                fileExtension={receiptSource.fileExtension}
                receiptFilename={receiptFilename}
                receiptThumbnail={receiptSource.receiptThumbnail}
                resolvedReceiptImage={typeof receiptSource.resolvedReceiptImage === 'string' ? receiptSource.resolvedReceiptImage : undefined}
                effectiveReceiptSource={receiptSource.effectiveReceiptSource}
                receiptPageCount={transaction?.receipt?.pageCount ?? 0}
                receiptPhotoPageCount={transaction?.receipt?.pages?.length ?? 0}
                isOdometerDistanceRequest={isOdometerDistanceRequest}
                isDistanceRequest={isDistanceRequest}
                isMapDistanceRequest={isMapBasedDistanceRequest(transaction)}
                compactReceiptContainerStyle={compact.compactReceiptContainerStyle}
                onPDFLoadError={onPDFLoadError}
                onPDFPassword={onPDFPassword}
                onPDFLoadSuccess={compact.endReceiptLoadSpan}
                onCompactReceiptContainerLayout={compact.handleCompactReceiptContainerLayout}
                onReceiptLoad={compact.handleReceiptLoad}
            >
                {isReceiptEditable && <AddReceiptPageButton />}
            </ConfirmationReceiptThumbnail>
        );
    }

    const showReceiptEmptyState = !shouldHideEmptyState && shouldShowReceiptEmptyState(iouType, action, policy, isPerDiemRequest);
    if (!showReceiptEmptyState) {
        return null;
    }

    return (
        <ReceiptEmptyState
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.RECEIPT_EMPTY_STATE}
            onPress={() => {
                if (!transactionID) {
                    return;
                }
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID)));
            }}
            isCompact={!compact.isCompactMode}
            style={[compact.isCompactMode ? undefined : styles.mt2, compact.isCompactMode && compact.compactReceiptStyle ? compact.compactReceiptStyle : undefined]}
        />
    );
}

export default ReceiptSection;
