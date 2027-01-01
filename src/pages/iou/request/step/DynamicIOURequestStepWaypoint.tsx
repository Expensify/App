import AddressSearch from '@components/AddressSearch';
import type {PredefinedPlace} from '@components/AddressSearch/types';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FormProvider from '@components/Form/FormProvider';
import InputWrapperWithRef from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';

import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useLocationBias from '@hooks/useLocationBias';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {isSafari} from '@libs/Browser';
import {addErrorMessage} from '@libs/ErrorUtils';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getSelectedRouteKey, hasManualDistanceOverride, hasRoute, isMapDistanceRequest, isWaypointNullIsland, waypointHasValidAddress} from '@libs/TransactionUtils';
import {isValidAddress} from '@libs/ValidationUtils';

import {removeWaypoint, saveWaypoint} from '@userActions/Transaction';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {RecentWaypoint, Transaction} from '@src/types/onyx';
import type {Waypoint} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useNavigation} from '@react-navigation/native';
import lodashIsEmpty from 'lodash/isEmpty';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

// Only grab the most recent 20 waypoints because that's all that is shown in the UI. This also puts them into the format of data
// that the google autocomplete component expects for it's "predefined places" feature.
function recentWaypointsSelector(waypoints: RecentWaypoint[] = []): PredefinedPlace[] {
    return waypoints
        .slice(0, CONST.RECENT_WAYPOINTS_NUMBER)
        .filter((waypoint) => waypoint.keyForList?.includes(CONST.YOUR_LOCATION_TEXT) !== true && waypoint.lat != null && waypoint.lng != null)
        .map((waypoint) => ({
            name: waypoint.name,
            description: waypoint.address ?? '',
            geometry: {
                location: {
                    lat: waypoint.lat ?? 0,
                    lng: waypoint.lng ?? 0,
                    latitude: waypoint.lat ?? 0,
                    longitude: waypoint.lng ?? 0,
                },
            },
        }));
}

type DynamicIOURequestStepWaypointProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_WAYPOINT> & {
    transaction: OnyxEntry<Transaction>;
};

function DynamicIOURequestStepWaypoint({
    route: {
        params: {action, iouType, pageIndex, transactionID},
    },
    transaction,
}: DynamicIOURequestStepWaypointProps) {
    const styles = useThemeStyles();
    const {contentHeaderHeight} = useContentHeaderHeight();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_WAYPOINT.path);
    const navigation = useNavigation();
    const isFocused = navigation.isFocused();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const textInput = useRef<ComponentRef<typeof TextInput> | null>(null);
    const parsedWaypointIndex = parseInt(pageIndex, 10);

    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);

    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isSplit = iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE;
    const isEditingSplit = isSplit && isEditing;
    const currentTransaction = isEditingSplit && !lodashIsEmpty(splitDraftTransaction) ? splitDraftTransaction : transaction;
    const shouldPassSplitDraft = isEditingSplit && !lodashIsEmpty(splitDraftTransaction);

    const allWaypoints = currentTransaction?.comment?.waypoints ?? {};
    const currentWaypoint = allWaypoints[`waypoint${pageIndex}`] ?? {};
    const waypointCount = Object.keys(allWaypoints).length;
    const filledWaypointCount = Object.values(allWaypoints).filter((waypoint) => !isEmptyObject(waypoint)).length;
    const [caretHidden, setCaretHidden] = useState(false);

    const [userLocation] = useOnyx(ONYXKEYS.USER_LOCATION);
    const [recentWaypoints] = useOnyx(ONYXKEYS.NVP_RECENT_WAYPOINTS, {selector: recentWaypointsSelector});

    const waypointDescriptionKey: TranslationPaths = parsedWaypointIndex === 0 ? 'distance.waypointDescription.start' : 'distance.waypointDescription.stop';

    const locationBias = useLocationBias(allWaypoints, userLocation);
    const waypointAddress = currentWaypoint.address ?? '';
    const shouldDisableEditor =
        isFocused &&
        (Number.isNaN(parsedWaypointIndex) || parsedWaypointIndex < 0 || parsedWaypointIndex > waypointCount || (filledWaypointCount < 2 && parsedWaypointIndex >= waypointCount));

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const validate = (values: FormOnyxValues<'waypointForm'>): Partial<Record<string, TranslationPaths>> => {
        const errors = {};
        const waypointValue = values[`waypoint${pageIndex}`] ?? '';
        if (isOffline && waypointValue !== '' && !isValidAddress(waypointValue)) {
            addErrorMessage(errors, `waypoint${pageIndex}`, translate('bankAccount.error.address'));
        }

        // If the user is online, and they are trying to save a value without using the autocomplete, show an error message instructing them to use a selected address instead.
        // That enables us to save the address with coordinates when it is selected
        if (!isOffline && waypointValue !== '' && waypointAddress !== waypointValue) {
            addErrorMessage(errors, `waypoint${pageIndex}`, translate('distance.error.selectSuggestedAddress'));
        }

        return errors;
    };

    const save = async (waypoint: FormOnyxValues<'waypointForm'>) => {
        const allRecentWaypoints = await Onyx.get(ONYXKEYS.NVP_RECENT_WAYPOINTS);
        saveWaypoint({
            transactionID,
            index: pageIndex,
            waypoint,
            isDraft: shouldUseTransactionDraft(action),
            recentWaypointsList: allRecentWaypoints,
            isSplitDraftTransaction: shouldPassSplitDraft,
        });
    };

    const submit = async (values: FormOnyxValues<'waypointForm'>) => {
        const waypointValue = values[`waypoint${pageIndex}`] ?? '';
        // Allows letting you set a waypoint to an empty value
        if (waypointValue === '') {
            removeWaypoint(currentTransaction, pageIndex, shouldUseTransactionDraft(action), shouldPassSplitDraft ? splitDraftTransaction : undefined);
        }

        // While the user is offline, the auto-complete address search will not work
        // Therefore, we're going to save the waypoint as just the address, and the lat/long will be filled in on the backend
        if (isOffline && waypointValue) {
            const waypoint = {
                address: waypointValue,
                name: values.name,
                lat: values.lat,
                lng: values.lng,
                keyForList: `${typeof values.name === 'string' ? values.name : 'waypoint'}_${Date.now()}`,
            };
            await save(waypoint);
        }

        // Other flows will be handled by selecting a waypoint with selectWaypoint as this is mainly for the offline flow
        goBack();
    };

    const selectWaypoint = async (values: Waypoint) => {
        const isSameWaypoint = values.address === currentWaypoint.address && values.name === currentWaypoint.name && values.lat === currentWaypoint.lat && values.lng === currentWaypoint.lng;
        const isCreatingMapExpense = action === CONST.IOU.ACTION.CREATE && !isSplit && isMapDistanceRequest(transaction);

        // Saving an unchanged stop clears the draft's routes, including any alternate the user picked.
        if (isCreatingMapExpense && isSameWaypoint && !isOffline && transaction && !transaction.isReusedRoute) {
            const hasFixedLocation =
                waypointHasValidAddress(values) && values.address !== CONST.YOUR_LOCATION_TEXT && Number.isFinite(values.lat) && Number.isFinite(values.lng) && !isWaypointNullIsland(values);
            const selectedRoute = transaction.routes?.[transaction.comment?.selectedRouteKey ?? getSelectedRouteKey(transaction)];
            const isRouteReady =
                !transaction.comment?.isLoading &&
                !transaction.errorFields?.route &&
                hasRoute(transaction) &&
                !!selectedRoute?.geometry?.coordinates?.length &&
                (selectedRoute.distance ?? 0) > 0;
            if (hasFixedLocation && isRouteReady && !hasManualDistanceOverride(transaction)) {
                goBack();
                return;
            }
        }

        const allRecentWaypoints = await Onyx.get(ONYXKEYS.NVP_RECENT_WAYPOINTS);
        const waypoint = {
            lat: values.lat,
            lng: values.lng,
            address: values.address,
            name: values.name,
            keyForList: `${values.name ?? 'waypoint'}_${Date.now()}`,
        };

        saveWaypoint({
            transactionID,
            index: pageIndex,
            waypoint,
            isDraft: shouldUseTransactionDraft(action),
            recentWaypointsList: allRecentWaypoints,
            isSplitDraftTransaction: shouldPassSplitDraft,
        });
        goBack();
    };

    const onScroll = () => {
        if (!isSafari()) {
            return;
        }
        textInput.current?.measureInWindow((x, y) => {
            if (y < contentHeaderHeight) {
                setCaretHidden(true);
            } else {
                setCaretHidden(false);
            }
        });
    };

    const resetCaretHiddenValue = () => {
        setCaretHidden(false);
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            onEntryTransitionEnd={() => textInput.current?.focus()}
            shouldEnableMaxHeight
            testID="DynamicIOURequestStepWaypoint"
        >
            <FullPageNotFoundView shouldShow={shouldDisableEditor}>
                <HeaderWithBackButtonAndTitle
                    title={translate(waypointDescriptionKey)}
                    onBackButtonPress={goBack}
                />
                <FormProvider
                    style={[styles.flexGrow1, styles.mh5]}
                    formID={ONYXKEYS.FORMS.WAYPOINT_FORM}
                    enabledWhenOffline
                    validate={validate}
                    onSubmit={submit}
                    shouldValidateOnChange={false}
                    shouldValidateOnBlur={false}
                    submitButtonText={translate('common.save')}
                    shouldHideFixErrorsAlert
                    onScroll={onScroll}
                    shouldRenderFooterAboveSubmit
                    footerContent={
                        !!waypointAddress && (
                            <Button
                                style={[styles.mb3]}
                                onPress={() => {
                                    removeWaypoint(transaction, pageIndex, shouldUseTransactionDraft(action), shouldPassSplitDraft ? splitDraftTransaction : undefined);
                                    goBack();
                                }}
                                size={CONST.BUTTON_SIZE.LARGE}
                                sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.WAYPOINT_REMOVE_BUTTON}
                            >
                                <Button.Text>{translate('common.remove')}</Button.Text>
                            </Button>
                        )
                    }
                >
                    <View>
                        <InputWrapperWithRef
                            InputComponent={AddressSearch}
                            locationBias={locationBias}
                            canUseCurrentLocation
                            inputID={`waypoint${pageIndex}`}
                            ref={(e: AnimatedTextInputRef | null) => {
                                textInput.current = e;
                            }}
                            hint={!isOffline ? translate('distance.error.selectSuggestedAddress') : ''}
                            containerStyles={[styles.mt4]}
                            label={translate('distance.address')}
                            defaultValue={waypointAddress}
                            onPress={selectWaypoint}
                            maxInputLength={CONST.FORM_CHARACTER_LIMIT}
                            renamedInputKeys={{
                                address: `waypoint${pageIndex}`,
                                city: '',
                                country: '',
                                street: '',
                                street2: '',
                                zipCode: '',
                                lat: '',
                                lng: '',
                                state: '',
                            }}
                            predefinedPlaces={recentWaypoints}
                            resultTypes=""
                            caretHidden={caretHidden}
                            onValueChange={resetCaretHiddenValue}
                        />
                    </View>
                </FormProvider>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default withWritableReportOrNotFound(withFullTransactionOrNotFound(DynamicIOURequestStepWaypoint), true);
