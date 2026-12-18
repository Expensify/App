import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ReceiptCropView from '@components/ReceiptCropView';
import type {CropRect} from '@components/ReceiptCropView';
import ReceiptScanningLine from '@components/ReceiptScanningLine';
import ReceiptPageNavigatorOverlay from '@components/ReportActionItem/ReceiptPageNavigatorOverlay';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TranslatedReceiptCard, {TranslatedReceiptCurrency} from '@components/TranslatedReceiptCard';

import useAllTransactions from '@hooks/useAllTransactions';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';
import useReceiptTranslation from '@hooks/useReceiptTranslation';
import useReceiptUpgradeCount from '@hooks/useReceiptUpgradeCount';
import useRestartOnOdometerImagesFailure from '@hooks/useRestartOnOdometerImagesFailure';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftHasUserEdits} from '@libs/actions/IOU/MoneyRequest';
import {detachReceipt, navigateToStartStepIfScanFileCannotBeRead, replaceReceipt, setMoneyRequestReceipt} from '@libs/actions/IOU/Receipt';
import {deleteDraftReceiptPage, replaceDraftReceiptPage} from '@libs/actions/IOU/ReceiptPages';
import {removeMoneyRequestOdometerImage, setMoneyRequestOdometerImage} from '@libs/actions/OdometerTransactionUtils';
import {showOriginalReceipt} from '@libs/actions/ReceiptTranslation';
import {openReport} from '@libs/actions/Report';
import {isDelegateSession, isExpiredSession} from '@libs/actions/Session';
import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import cropOrRotateImage from '@libs/cropOrRotateImage';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import fetchImage from '@libs/fetchImage';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {AttachmentModalScreensParamList} from '@libs/Navigation/types';
import openPDFInNewTab from '@libs/openPDFInNewTab';
import ReceiptStorage from '@libs/ReceiptStorage';
import {addUpgradeFragment, removeUpgradeFragment} from '@libs/ReceiptStorage/receiptUpgrades';
import {getReceiptPages, getThumbnailAndImageURIs} from '@libs/ReceiptUtils';
import {resolveTransactionThreadReport, isTrackExpenseAction} from '@libs/ReportActionsUtils';
import {canEditFieldOfMoneyRequest, isMoneyRequestReport, isTrackExpenseReport} from '@libs/ReportUtils';
import {createReceiptImageLoadReporter} from '@libs/telemetry/ReceiptImageLoadLog';
import {logReceiptAdoptFailed, logReceiptImageEditFailed} from '@libs/telemetry/ReceiptObservability';
import {
    getRequestType,
    hasEReceipt,
    hasMissingSmartscanFields,
    hasOdometerImageSource,
    hasReceipt,
    hasReceiptSource,
    isMapBasedDistanceRequest,
    isOdometerDistanceRequest,
    isReceiptBeingScanned,
    isReceiptScanBlockingEdit,
} from '@libs/TransactionUtils';
import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';

import type {AttachmentModalBaseContentProps, ThreeDotsMenuItemFactory} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';
import AttachmentModalContainer from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';

import type {RotationDegrees} from 'react-fast-pdf';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {getParentReportActionSelector, transactionThreadReportIDSelector} from '@selectors/ReportAction';
import {Str} from 'expensify-common';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

import useDownloadAttachment from './hooks/useDownloadAttachment';

// The viewer and each pending edit need the same URL until they finish reading the image.
function createFetchedImage(source: string, uri: string) {
    let readers = 1;

    function release() {
        readers -= 1;
        if (readers === 0 && uri.startsWith('blob:')) {
            URL.revokeObjectURL(uri);
        }
    }

    return {
        source,
        uri,
        release,
        retain() {
            readers += 1;
            return release;
        },
    };
}

/** Each press turns the PDF a quarter turn counter-clockwise. */
function getNextPdfRotation(rotation: RotationDegrees): RotationDegrees {
    switch (rotation) {
        case 0:
            return 270;
        case 270:
            return 180;
        case 180:
            return 90;
        default:
            return 0;
    }
}

/** The receipt screen and the two receipt preview screens share this content. */
type ReceiptScreen = typeof SCREENS.TRANSACTION_RECEIPT | typeof SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW | typeof SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW;

function TransactionReceiptModalContent({navigation, route}: AttachmentModalScreenProps<ReceiptScreen>) {
    // The params of the two preview screens fit the params of the receipt screen, which marks their extra fields optional.
    const receiptParams: AttachmentModalScreensParamList[typeof SCREENS.TRANSACTION_RECEIPT] = route.params;
    const {reportID, transactionID, action, iouType: iouTypeParam, readonly: readonlyParam, mergeTransactionID, imageType, isEditingConfirmation, backToReport} = receiptParams;

    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {isOffline} = useNetwork();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Camera',
        'Download',
        'Crop',
        'Trashcan',
        'Rotate',
        'Close',
        'Checkmark',
        'AttachmentNotFound',
        'Translate',
        'ArrowsLeftRight',
        'NewWindow',
    ]);

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [hasReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: Boolean});
    const allTransactions = useAllTransactions();
    const transactionMain = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`];
    const [transactionDraft] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${getNonEmptyStringOnyxID(transactionID)}`);
    const [reportLoadingState = CONST.DEFAULT_REPORT_LOADING_STATE] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const policy = usePolicy(report?.policyID);
    const delegateAccountID = useDelegateAccountID();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const platform = getPlatform();
    const isNative = platform === CONST.PLATFORM.ANDROID || platform === CONST.PLATFORM.IOS;

    // If we have a merge transaction, we need to use the receipt from the merge transaction
    const [mergeTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${getNonEmptyStringOnyxID(mergeTransactionID)}`);

    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);

    const isDraftTransaction = !!action;
    const draftTransactionID = isDraftTransaction ? transactionID : undefined;

    // Determine which transaction to use based on the scenario
    let transaction;
    if (isDraftTransaction) {
        transaction = transactionDraft;
    } else if (mergeTransactionID && mergeTransaction && transactionMain) {
        // If we have a merge transaction, we need to use the receipt from the merge transaction
        transaction = {
            ...transactionMain,
            receipt: mergeTransaction.receipt,
        };
    } else {
        transaction = transactionMain;
    }

    useRestartOnOdometerImagesFailure(isDraftTransaction && isOdometerDistanceRequest(transaction) ? transaction : undefined, reportID, iouTypeParam ?? CONST.IOU.TYPE.SUBMIT, backToReport);

    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [transactionThreadReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {
        selector: transactionThreadReportIDSelector(transaction?.transactionID),
    });
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transaction?.transactionID)}`);
    const receiptURIs = getThumbnailAndImageURIs(transaction);
    const isLocalFile = receiptURIs.isLocalFile;
    const isAuthTokenRequired = !isLocalFile && !isDraftTransaction;
    const readonly = readonlyParam === 'true';
    // Handle odometer images when imageType is provided
    const isOdometerImage = !!imageType;
    let odometerImage: FileObject | string | undefined;
    if (isOdometerImage) {
        odometerImage = imageType === CONST.IOU.ODOMETER_IMAGE_TYPE.START ? transaction?.comment?.odometerStartImage : transaction?.comment?.odometerEndImage;
    }
    const odometerFile = typeof odometerImage !== 'string' ? odometerImage : undefined;
    const odometerFilename = odometerFile?.name ?? (typeof odometerImage === 'string' ? odometerImage.split('/').pop() : undefined);
    const odometerUriExtension = odometerFilename?.split('.').pop()?.toLowerCase();
    const odometerFileType = odometerFile?.type ?? (odometerUriExtension ? `image/${odometerUriExtension}` : CONST.IMAGE_FILE_FORMAT.JPEG);
    const [odometerImageSource, setOdometerImageSource] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (!isOdometerImage || !odometerImage) {
            setOdometerImageSource(undefined);
            return;
        }

        if (typeof odometerImage === 'string') {
            setOdometerImageSource(odometerImage);
            return;
        }

        if ('uri' in odometerImage && typeof odometerImage.uri === 'string' && odometerImage.uri.length > 0) {
            setOdometerImageSource(odometerImage.uri);
            return;
        }

        if (!(odometerImage instanceof File)) {
            setOdometerImageSource(undefined);
            return;
        }

        const blobUrl = URL.createObjectURL(odometerImage);
        setOdometerImageSource(blobUrl);

        return () => {
            URL.revokeObjectURL(blobUrl);
        };
    }, [isOdometerImage, odometerImage]);

    // A draft receipt taken over several photos is shown one page at a time, and Rotate and Crop edit that page
    const receiptPages = isDraftTransaction && !isOdometerImage ? getReceiptPages(transactionDraft?.receipt) : [];
    const isMultiPageDraftReceipt = receiptPages.length > 1;
    // A one-photo camera receipt is edited as a page too, so Rotate and Crop keep the camera mode that Add page needs
    const shouldEditAsPage = isMultiPageDraftReceipt || (receiptPages.length === 1 && !!transactionDraft?.receipt?.cameraMode);
    const [selectedPageIndex, setSelectedPageIndex] = useState(0);
    // Deleting the last page leaves the selection past the end, so it falls back to the new last page
    const pageIndex = Math.min(selectedPageIndex, Math.max(receiptPages.length - 1, 0));
    const currentPage = isMultiPageDraftReceipt ? receiptPages.at(pageIndex) : undefined;

    // Use odometer image if imageType is provided (it's present only when we display odometer image) otherwise use receipt
    const receiptSource = isDraftTransaction ? ReceiptStorage.resolve(currentPage?.source ?? transactionDraft?.receipt?.source) : tryResolveUrlFromApiRoot(receiptURIs.image ?? '');
    const source = isOdometerImage ? odometerImageSource : receiptSource;

    const receiptUpgradeCount = useReceiptUpgradeCount(isDraftTransaction && !isOdometerImage && typeof source === 'string' ? source : undefined);
    const addShownUpgradeFragment = <T,>(uri: T) => (typeof uri === 'string' ? addUpgradeFragment(uri, receiptUpgradeCount) : uri);
    const removeShownUpgradeFragment = <T,>(uri: T) => (typeof uri === 'string' ? removeUpgradeFragment(uri) : uri);
    const [fetchedImage, setFetchedImage] = useState<ReturnType<typeof createFetchedImage>>();
    const [loadedScanningImageUri, setLoadedScanningImageUri] = useState<string>();

    const parentReportAction = getParentReportActionSelector(parentReportActions, report?.parentReportActionID);
    const receiptFieldParams = {
        reportAction: parentReportAction,
        fieldToEdit: CONST.EDIT_REQUEST_FIELD.RECEIPT,
        transaction,
        rules,
        reportNameValuePairs: undefined,
        reportActions: parentReportActions,
    };
    const canEditReceipt = canEditFieldOfMoneyRequest(receiptFieldParams);
    const transactionThread = resolveTransactionThreadReport(transaction, transactionThreadReport, report, parentReportAction);
    const canDeleteReceipt = canEditFieldOfMoneyRequest({...receiptFieldParams, isDeleteAction: true});

    const receiptFilename = transaction?.receipt?.filename;
    // Odometer photos are stitched into the receipt only while the expense is a draft, so a created expense's receipt can be replaced like any other
    const isStitchedOdometerReceipt = isDraftTransaction && isOdometerDistanceRequest(transaction) && !imageType;

    const canEditReceiptButtons = ((canEditReceipt && !readonly) || isDraftTransaction) && !transaction?.receipt?.isTestDriveReceipt;
    const shouldShowReplaceReceiptButton = canEditReceiptButtons && !isStitchedOdometerReceipt;
    const shouldShowDeleteReceiptButton = canDeleteReceipt && !readonly && !isDraftTransaction && !transaction?.receipt?.isTestDriveReceipt;

    const isEReceipt = transaction && !hasReceiptSource(transaction) && hasEReceipt(transaction);
    const displayedReceiptFilename = currentPage?.filename ?? receiptFilename;
    const fileName = (isOdometerImage ? odometerFilename : displayedReceiptFilename) ?? '';
    const isImage = !!fileName && Str.isImage(fileName);
    const isPDF = !!fileName && Str.isPDF(fileName);
    const fileType = isOdometerImage ? odometerFileType : (currentPage?.type ?? transaction?.receipt?.type ?? CONST.IMAGE_FILE_FORMAT.JPEG);
    const isTrackExpenseActionValue = isTrackExpenseAction(parentReportAction);
    const iouType = iouTypeParam ?? (isTrackExpenseActionValue ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT);

    const {showConfirmModal} = useConfirmModal();
    const [pdfRotation, setPdfRotation] = useState<RotationDegrees>(0);
    const [isRotating, setIsRotating] = useState(false);
    const [isCropping, setIsCropping] = useState(false);
    const [isCropSaving, setIsCropSaving] = useState(false);
    const [cropRect, setCropRect] = useState<CropRect | null>(null);
    const styles = useThemeStyles();
    const {canTranslate, isTranslateDisabled, isTranslating, translatedReceiptRows, translatedReceiptCurrency, startTranslation, showOriginal} = useReceiptTranslation(transaction);
    const shouldShowTranslateButton = canTranslate && !isDraftTransaction && !isOdometerImage && !isReceiptScanBlockingEdit(transaction);

    // Every visit starts on the original receipt
    useEffect(
        () => () => {
            if (!transaction?.transactionID) {
                return;
            }
            showOriginalReceipt(transaction.transactionID);
        },
        [transaction?.transactionID],
    );

    useEffect(() => {
        if ((!!report && !!transaction) || isDraftTransaction) {
            return;
        }
        openReport({
            reportID,
            introSelected,
            conciergeChat,
            hasReportActions,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
        });
        // I'm disabling the warning, as it expects to use exhaustive deps, even though we want this useEffect to run only on the first render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const needsDownload = isAuthTokenRequired && typeof source === 'string';
    // An expired session can still have a token while the displayed image requests reauthentication.
    const hasUsableToken = !!session?.encryptedAuthToken && (isDelegateSession(session) || (!!session.creationDate && !isExpiredSession(session.creationDate)));
    const sourceToFetch = needsDownload && isImage && hasUsableToken ? source : undefined;
    const getAuthToken = useEffectEvent(() => session?.encryptedAuthToken);
    const retryFailedDownload = useRef<(() => Promise<void>) | null>(null);
    const currentImage = fetchedImage?.source === sourceToFetch ? fetchedImage : undefined;
    const sourceUri = needsDownload ? currentImage?.uri : source;

    useEffect(() => {
        if (!sourceToFetch) {
            return;
        }

        let cancelled = false;
        let image: ReturnType<typeof createFetchedImage> | undefined;

        async function download(uri: string, failedToken?: string) {
            const token = getAuthToken();
            if (!token || token === failedToken) {
                return;
            }

            retryFailedDownload.current = null;
            try {
                const localUri = await fetchImage(uri, token);
                image = createFetchedImage(uri, localUri);
                if (cancelled) {
                    image.release();
                    return;
                }
                setFetchedImage(image);
            } catch {
                if (cancelled) {
                    return;
                }
                // The token may have changed while this request was in flight.
                retryFailedDownload.current = () => download(uri, token);
                await retryFailedDownload.current();
            }
        }

        download(sourceToFetch);

        return () => {
            cancelled = true;
            retryFailedDownload.current = null;
            image?.release();
            setFetchedImage(undefined);
        };
    }, [sourceToFetch]);

    useEffect(() => {
        retryFailedDownload.current?.();
    }, [session?.encryptedAuthToken]);

    const receiptPath = transaction?.receipt?.source;

    useEffect(() => {
        if (!isDraftTransaction || !iouType || !transaction || isOdometerImage) {
            return;
        }

        const requestType = getRequestType(transaction);
        const receiptType = transaction?.receipt?.type;
        navigateToStartStepIfScanFileCannotBeRead(
            receiptFilename,
            receiptPath,
            () => {},
            requestType,
            iouType,
            transactionID,
            reportID,
            receiptType,
            () =>
                Navigation.goBack(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID),
                        // The confirmation page is the explicit base so the scan step still goes back to it once the receipt is retaken.
                        ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, iouType, transactionID, reportID),
                    ),
                ),
        );

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [receiptPath]);

    const moneyRequestReportID = isMoneyRequestReport(report) ? report?.reportID : report?.parentReportID;

    const isTrackExpenseReportValue = isTrackExpenseReport(report);

    const shouldShowNotFoundPage =
        isTrackExpenseReportValue || isDraftTransaction || transaction?.reportID === CONST.REPORT.SPLIT_REPORT_ID || readonly ? !transaction : moneyRequestReportID !== transaction?.reportID;

    let originalFileName = isDraftTransaction ? displayedReceiptFilename : receiptURIs?.filename;
    if (isOdometerImage) {
        originalFileName = odometerFile?.name;
    }
    let headerTitle: string;
    if (isOdometerImage) {
        headerTitle = imageType === CONST.IOU.ODOMETER_IMAGE_TYPE.START ? translate('distance.odometer.startTitle') : translate('distance.odometer.endTitle');
    } else {
        headerTitle = translate('common.receipt');
    }

    /**
     * Detach the receipt and close the modal.
     */
    const deleteReceiptAndClose = () => {
        detachReceipt({
            transaction,
            transactionPolicy: policy,
            transactionPolicyTagList: policyTagList,
            transactionViolations,
            transactionReport,
            isVendorMatchingBetaEnabled,
            transactionThreadReport: transactionThread,
            delegateAccountID,
            currentUserPersonalDetails,
            transactionPolicyCategories: policyCategories,
        });
        navigation.goBack();
    };

    /**
     * Remove odometer image and close the modal.
     */
    const deleteOdometerImageAndClose = () => {
        if (!transaction?.transactionID || !imageType) {
            return;
        }
        removeMoneyRequestOdometerImage(transaction, imageType, isDraftTransaction, !isEditingConfirmation);
        if (shouldUseTransactionDraft(action)) {
            setDraftHasUserEdits(transaction.transactionID);
        }
        const odometerGoBackRoute =
            isOdometerImage &&
            (isEditingConfirmation === true
                ? ROUTES.MONEY_REQUEST_STEP_DISTANCE_ODOMETER.getRoute(action ?? CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID)
                : ROUTES.DISTANCE_REQUEST_CREATE_TAB_ODOMETER.getRoute(action ?? CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport));
        Navigation.goBack(odometerGoBackRoute || undefined);
    };

    const onDownloadAttachment = useDownloadAttachment({
        isAuthTokenRequired,
        draftTransactionID,
    });

    const allowDownload = !isEReceipt;

    const applyDurableReceipt = (imageUri: string, filename: string, file: File | CustomRNImageManipulatorResult, isSameReceipt?: boolean) => {
        if (!transaction?.transactionID) {
            return Promise.resolve();
        }
        return ReceiptStorage.adopt(imageUri, filename)
            .then((durableName) => ReceiptStorage.toLocalUri(durableName))
            .catch((error: unknown) => {
                logReceiptAdoptFailed({error, captureSource: 'replace'});
                return imageUri;
            })
            .then((durableUri) => {
                // Native image manipulation returns a plain result that points at a file URI, so only a web `File` can be copied into a new `File`.
                const durableFile =
                    file instanceof File
                        ? Object.assign(new File([file], file.name || filename, {type: file.type}), {uri: durableUri, source: durableUri})
                        : {...file, uri: durableUri, source: durableUri};
                if (isOdometerImage) {
                    setMoneyRequestOdometerImage(transaction, imageType, durableFile, isDraftTransaction, !isEditingConfirmation);
                    if (shouldUseTransactionDraft(action)) {
                        setDraftHasUserEdits(transaction.transactionID);
                    }
                } else if (shouldEditAsPage) {
                    replaceDraftReceiptPage(transaction.transactionID, receiptPages, pageIndex, {source: durableUri, filename, type: fileType});
                } else if (isDraftTransaction) {
                    setMoneyRequestReceipt(transaction.transactionID, durableUri, filename, isDraftTransaction, file.type);
                } else {
                    replaceReceipt({
                        isVendorMatchingBetaEnabled,
                        transaction,
                        file: durableFile,
                        source: durableUri,
                        transactionPolicyCategories: policyCategories,
                        transactionPolicy: policy,
                        transactionPolicyTagList: policyTagList,
                        transactionViolations,
                        transactionReport,
                        delegateAccountID,
                        currentUserPersonalDetails,
                        transactionThreadReport: transactionThread,
                        ...(isSameReceipt ? {state: transaction?.receipt?.state, isSameReceipt: true} : {}),
                    });
                }
            });
    };

    const rotateReceipt = () => {
        if (!transaction?.transactionID || typeof sourceUri !== 'string' || !sourceUri || !isImage) {
            return;
        }

        const releaseImage = currentImage?.retain();
        setIsRotating(true);
        cropOrRotateImage(sourceUri, [{rotate: -90}], {
            compress: 1,
            name: fileName,
            type: fileType,
        })
            .then((rotatedImage) => {
                if (!rotatedImage) {
                    setIsRotating(false);
                    logReceiptImageEditFailed({step: 'rotate'});
                    return Promise.resolve();
                }

                const imageUriResult = 'uri' in rotatedImage && rotatedImage.uri ? rotatedImage.uri : undefined;
                if (!imageUriResult) {
                    setIsRotating(false);
                    logReceiptImageEditFailed({step: 'rotate'});
                    return Promise.resolve();
                }

                // The edit is still applied so the flow behaves as before, but the receipt the user sees is unchanged
                if ('isOriginalFallback' in rotatedImage && rotatedImage.isOriginalFallback) {
                    logReceiptImageEditFailed({step: 'rotate', reason: 'originalFallback'});
                }

                const file = rotatedImage;
                const rotatedFilename = file.name ?? displayedReceiptFilename;

                return applyDurableReceipt(imageUriResult, rotatedFilename, file, true).then(() => {
                    setIsRotating(false);
                });
            })
            .catch((error: unknown) => {
                setIsRotating(false);
                logReceiptImageEditFailed({step: 'rotate', error});
            })
            .finally(releaseImage);
    };

    const shouldShowRotateAndCropReceiptButton =
        canEditReceiptButtons &&
        transaction &&
        (hasReceiptSource(transaction) || (isOdometerImage && hasOdometerImageSource(transaction, imageType))) &&
        !isEReceipt &&
        !transaction?.receipt?.isTestDriveReceipt &&
        isImage;

    const enterCropMode = () => {
        setIsCropping(true);
        setCropRect(null);
    };

    const exitCropMode = () => {
        setIsCropping(false);
        setCropRect(null);
    };

    const handleCropChange = (crop: CropRect) => {
        setCropRect(crop);
    };

    const saveCrop = () => {
        if (!transaction?.transactionID || typeof sourceUri !== 'string' || !sourceUri || !isImage || !cropRect || cropRect.width < 1 || cropRect.height < 1) {
            exitCropMode();
            return;
        }

        const releaseImage = currentImage?.retain();
        setIsCropSaving(true);
        cropOrRotateImage(
            sourceUri,
            [
                {
                    crop: {
                        originX: Math.max(0, Math.floor(cropRect.x)),
                        originY: Math.max(0, Math.floor(cropRect.y)),
                        width: Math.max(1, Math.floor(cropRect.width)),
                        height: Math.max(1, Math.floor(cropRect.height)),
                    },
                },
            ],
            {
                compress: 1,
                name: fileName,
                type: fileType,
            },
        )
            .then((croppedImage) => {
                if (!croppedImage) {
                    setIsCropSaving(false);
                    logReceiptImageEditFailed({step: 'crop'});
                    return Promise.resolve();
                }

                const imageUriResult = 'uri' in croppedImage && croppedImage.uri ? croppedImage.uri : undefined;
                if (!imageUriResult) {
                    setIsCropSaving(false);
                    logReceiptImageEditFailed({step: 'crop'});
                    return Promise.resolve();
                }

                // The edit is still applied so the flow behaves as before, but the receipt the user sees is unchanged
                if ('isOriginalFallback' in croppedImage && croppedImage.isOriginalFallback) {
                    logReceiptImageEditFailed({step: 'crop', reason: 'originalFallback'});
                }

                const file = croppedImage;
                const croppedFilename = file.name ?? displayedReceiptFilename;

                return applyDurableReceipt(imageUriResult, croppedFilename, file, true).then(() => {
                    setIsCropSaving(false);
                    exitCropMode();
                });
            })
            .catch((error: unknown) => {
                setIsCropSaving(false);
                logReceiptImageEditFailed({step: 'crop', error});
            })
            .finally(releaseImage);
    };

    const threeDotsMenuItems: ThreeDotsMenuItemFactory = ({file, source: innerSource, isLocalSource}) => {
        const menuItems = [];
        const originalSource = removeShownUpgradeFragment(innerSource);
        // Generated distance receipts are cards, not the PDF stored for Expensify Classic.
        if (
            !isNative &&
            !isEReceipt &&
            !isMapBasedDistanceRequest(transaction) &&
            typeof originalSource === 'string' &&
            !!originalSource &&
            (Str.isPDF(originalSource) || Str.isPDF(file?.name ?? ''))
        ) {
            menuItems.push({
                icon: expensifyIcons.NewWindow,
                text: translate('common.openPDFInNewTab'),
                disabled: isAuthTokenRequired && !session?.encryptedAuthToken,
                onSelected: () => {
                    const url = isAuthTokenRequired ? addEncryptedAuthTokenToURL(originalSource, session?.encryptedAuthToken ?? '') : originalSource;
                    openPDFInNewTab(url);
                },
                // Keep user activation so opening the tab does not wait for the menu animation.
                shouldCallAfterModalHide: false,
                sentryLabel: CONST.SENTRY_LABEL.RECEIPT_MODAL.OPEN_PDF_IN_NEW_TAB,
            });
        }
        if ((!isOffline && allowDownload && !isLocalSource) || !!draftTransactionID) {
            menuItems.push({
                icon: expensifyIcons.Download,
                text: translate('common.download'),
                onSelected: () => onDownloadAttachment({source: removeShownUpgradeFragment(innerSource), file}),
                shouldCallAfterModalHide: true,
                sentryLabel: CONST.SENTRY_LABEL.RECEIPT_MODAL.DOWNLOAD_RECEIPT,
            });
        }

        // An edit that is still saving writes back the page list it started from, so a page deleted meanwhile would come back
        if (isMultiPageDraftReceipt && !isRotating && !isCropSaving) {
            menuItems.push({
                icon: expensifyIcons.Trashcan,
                text: translate('receipt.deleteImage'),
                onSelected: async () => {
                    const result = await showConfirmModal({
                        title: translate('receipt.deleteImage'),
                        prompt: translate('receipt.deleteImageConfirmation'),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });
                    if (result.action !== ModalActions.CONFIRM || !transaction?.transactionID) {
                        return;
                    }
                    deleteDraftReceiptPage(transaction.transactionID, receiptPages, pageIndex);
                },
                shouldCallAfterModalHide: true,
                sentryLabel: CONST.SENTRY_LABEL.RECEIPT_MODAL.DELETE_PAGE,
            });
        }

        const hasOnlyEReceipt = hasEReceipt(transaction) && !hasReceiptSource(transaction);
        const isDeletableReceipt =
            shouldShowDeleteReceiptButton && !hasOnlyEReceipt && hasReceipt(transaction) && !isReceiptBeingScanned(transaction) && !hasMissingSmartscanFields(transaction, transactionReport);
        const isDraftOdometer = isOdometerImage && isDraftTransaction;
        if (isDeletableReceipt || isDraftOdometer) {
            menuItems.push({
                icon: expensifyIcons.Trashcan,
                text: isOdometerImage ? translate('distance.odometer.deleteOdometerPhoto') : translate('receipt.deleteReceipt'),
                onSelected: async () => {
                    const result = await showConfirmModal({
                        title: isOdometerImage ? translate('distance.odometer.deleteOdometerPhoto') : translate('receipt.deleteReceipt'),
                        prompt: isOdometerImage ? translate('distance.odometer.deleteOdometerPhotoConfirmation') : translate('receipt.deleteConfirmation'),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });

                    if (result.action !== ModalActions.CONFIRM) {
                        return;
                    }

                    if (isOdometerImage) {
                        deleteOdometerImageAndClose();
                    } else {
                        deleteReceiptAndClose();
                    }
                },
                shouldCallAfterModalHide: true,
                sentryLabel: CONST.SENTRY_LABEL.RECEIPT_MODAL.DELETE_RECEIPT,
            });
        }
        return menuItems;
    };

    const displayedImageUri = addShownUpgradeFragment(sourceUri || source);
    const shouldShowScanningLine = isTranslating && !isPDF && typeof displayedImageUri === 'string' && !!displayedImageUri;
    const isWaitingForScanningImage = shouldShowScanningLine && loadedScanningImageUri !== displayedImageUri;

    let footerActionButtons;
    if (isCropping) {
        footerActionButtons = (
            <View style={[styles.flexRow, styles.gap2, styles.ph5, styles.pb5, styles.justifyContentCenter]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.CROP_CANCEL}
                    onPress={exitCropMode}
                    isDisabled={isCropSaving}
                    style={styles.transactionReceiptButton}
                >
                    <Button.Icon src={expensifyIcons.Close} />
                    <Button.Text>{translate('common.cancel')}</Button.Text>
                </Button>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.CROP_SAVE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={saveCrop}
                    isLoading={isCropSaving}
                    isDisabled={!cropRect || isCropSaving}
                    style={styles.transactionReceiptButton}
                >
                    <Button.Icon src={expensifyIcons.Checkmark} />
                    <Button.Text>{translate('common.save')}</Button.Text>
                </Button>
            </View>
        );
    } else if (isTranslating) {
        footerActionButtons = (
            // The receipt area already shows a spinner until the image loads, so this one stays hidden but keeps its space to avoid a layout jump
            <View style={[styles.ph5, styles.pb5, styles.alignItemsCenter, isWaitingForScanningImage && styles.opacity0]}>
                <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.SMALL} />
            </View>
        );
    } else if (translatedReceiptRows) {
        footerActionButtons = (
            <View style={[styles.ph5, styles.pb5, styles.alignItemsCenter]}>
                <Text
                    variant="label"
                    style={[styles.textSupporting, styles.textAlignCenter, styles.mb4]}
                >
                    {translate('receipt.translationDisclaimer')}
                </Text>
                <Button
                    onPress={showOriginal}
                    style={styles.transactionReceiptButton}
                    sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.VIEW_ORIGINAL_RECEIPT}
                >
                    <Button.Icon src={expensifyIcons.ArrowsLeftRight} />
                    <Button.Text>{translate('receipt.viewOriginal')}</Button.Text>
                </Button>
            </View>
        );
    } else if (!shouldShowRotateAndCropReceiptButton && !shouldShowReplaceReceiptButton && !isOdometerImage && !shouldShowTranslateButton) {
        footerActionButtons = null;
    } else {
        footerActionButtons = (
            <ScrollView
                style={styles.flexGrow0}
                contentContainerStyle={[styles.flexGrow1, styles.flexRow, styles.gap2, styles.ph5, styles.pb5, styles.justifyContentCenter]}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {!!shouldShowRotateAndCropReceiptButton && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.ROTATE}
                        onPress={rotateReceipt}
                        isLoading={isRotating}
                        isDisabled={isRotating}
                        style={styles.transactionReceiptButton}
                    >
                        <Button.Icon src={expensifyIcons.Rotate} />
                        <Button.Text>{translate('common.rotate')}</Button.Text>
                    </Button>
                )}
                {!!shouldShowRotateAndCropReceiptButton && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.CROP}
                        onPress={enterCropMode}
                        style={styles.transactionReceiptButton}
                    >
                        <Button.Icon src={expensifyIcons.Crop} />
                        <Button.Text>{translate('receipt.crop')}</Button.Text>
                    </Button>
                )}
                {isPDF && !isNative && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.ROTATE_PDF}
                        onPress={() => setPdfRotation(getNextPdfRotation)}
                        style={styles.transactionReceiptButton}
                    >
                        <Button.Icon src={expensifyIcons.Rotate} />
                        <Button.Text>{translate('common.rotate')}</Button.Text>
                    </Button>
                )}
                {shouldShowTranslateButton && (
                    <Button
                        onPress={startTranslation}
                        isDisabled={isTranslateDisabled}
                        style={styles.transactionReceiptButton}
                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.TRANSLATE_RECEIPT}
                    >
                        <Button.Icon src={expensifyIcons.Translate} />
                        <Button.Text>{translate('receipt.translate')}</Button.Text>
                    </Button>
                )}
                {(shouldShowReplaceReceiptButton || isOdometerImage) && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT_MODAL.REPLACE}
                        onPress={() => {
                            const getDestinationRoute = () => {
                                return isOdometerImage
                                    ? ROUTES.ODOMETER_IMAGE.getRoute(action ?? CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, imageType, isEditingConfirmation, backToReport)
                                    : // `getDestinationRoute` runs after the modal is dismissed, so the base is the screen underneath it.
                                      createDynamicRoute(
                                          DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(
                                              action ?? CONST.IOU.ACTION.EDIT,
                                              iouType,
                                              draftTransactionID ?? transaction?.transactionID,
                                              report?.reportID,
                                              // Replace acts on the page on screen, like Rotate and Crop
                                              isMultiPageDraftReceipt ? pageIndex + 1 : undefined,
                                          ),
                                      );
                            };
                            Navigation.dismissModal({
                                afterTransition: () => Navigation.navigate(getDestinationRoute()),
                            });
                        }}
                        style={styles.transactionReceiptButton}
                    >
                        <Button.Icon src={expensifyIcons.Camera} />
                        <Button.Text>{translate('common.replace')}</Button.Text>
                    </Button>
                )}
            </ScrollView>
        );
    }

    // Drawn on the photo, where the expense shows its page badge, so it doesn't take a row under the photo
    const pageNavigatorOverlay =
        isMultiPageDraftReceipt && !isCropping && !isTranslating && !translatedReceiptRows ? (
            <ReceiptPageNavigatorOverlay
                imageUri={typeof displayedImageUri === 'string' ? displayedImageUri : undefined}
                page={pageIndex + 1}
                pageCount={receiptPages.length}
                isLoading={isRotating || isCropSaving}
                onChangePage={(page) => setSelectedPageIndex(page - 1)}
            />
        ) : undefined;

    let customAttachmentContent;
    if (translatedReceiptRows && !isCropping) {
        customAttachmentContent = (
            <TranslatedReceiptCard rows={translatedReceiptRows}>{!!translatedReceiptCurrency && <TranslatedReceiptCurrency currency={translatedReceiptCurrency} />}</TranslatedReceiptCard>
        );
    } else if (shouldShowScanningLine) {
        customAttachmentContent = (
            <ReceiptScanningLine
                imageUri={displayedImageUri}
                isAuthTokenRequired={sourceUri ? false : isAuthTokenRequired}
                onLoad={() => setLoadedScanningImageUri(displayedImageUri)}
            />
        );
    } else if (!isCropping || typeof displayedImageUri !== 'string' || !displayedImageUri) {
        customAttachmentContent = null;
    } else {
        customAttachmentContent = (
            <ReceiptCropView
                imageUri={displayedImageUri}
                onCropChange={handleCropChange}
                isAuthTokenRequired={sourceUri ? false : isAuthTokenRequired}
            />
        );
    }

    const contentProps: AttachmentModalBaseContentProps = {
        source: addShownUpgradeFragment(source),
        originalFileName,
        report,
        headerTitle,
        threeDotsMenuItems,
        isAuthTokenRequired,
        isLoading: !transaction && reportLoadingState?.isLoadingInitialReportActions,
        shouldShowNotFoundPage,
        shouldShowCarousel: false,
        shouldShowRotateButton: false,
        pdfRotation,
        onDownloadAttachment: allowDownload ? undefined : onDownloadAttachment,
        transaction,
        shouldMinimizeMenuButton: false,
        footerActionButtons,
        customAttachmentContent,
        // ReceiptPageNavigatorOverlay insets itself by the same padding to find the photo
        attachmentViewContainerStyles: [styles.pv5, styles.ph2],
        attachmentOverlay: pageNavigatorOverlay,
        fallbackSource: expensifyIcons.AttachmentNotFound,
    };

    return (
        <ImageLoadEventContext.Provider value={isOdometerImage ? undefined : createReceiptImageLoadReporter(transaction, 'modal')}>
            <AttachmentModalContainer<ReceiptScreen>
                navigation={navigation}
                contentProps={contentProps}
            />
        </ImageLoadEventContext.Provider>
    );
}

export default TransactionReceiptModalContent;
