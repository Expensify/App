import Button from '@components/Button';
import DistanceRequestFooter from '@components/DistanceRequest/DistanceRequestFooter';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import DraggableList from '@components/DraggableList';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type Transaction from '@src/types/onyx/Transaction';
import type {WaypointCollection} from '@src/types/onyx/Transaction';
import type TransactionStateType from '@src/types/utils/TransactionStateType';

import type {ComponentRef} from 'react';
import type {RenderItemParams} from 'react-native-draggable-flatlist/lib/typescript/types';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type ErrorState = {
    shouldShowAtLeastTwoDifferentWaypointsError: boolean;
    atLeastTwoDifferentWaypointsError: boolean;
    duplicateWaypointsError: boolean;
    hasRouteError: boolean;
    getError: () => Errors;
};

type LoadingState = {
    isOffline: boolean;
    isLoadingRoute: boolean;
    shouldFetchRoute: boolean;
    isLoading: boolean;
};

type DistanceMapTabContentProps = {
    waypointItems: string[];
    waypoints: WaypointCollection;
    extractKey: (key: string) => string;
    updateWaypoints: (data: {data: string[]}) => void;
    scrollViewRef: React.RefObject<ComponentRef<typeof DraggableList<string>> | null>;
    renderItem: (params: RenderItemParams<string>) => React.JSX.Element;
    navigateToWaypointEditPage: (index: number) => void;
    transaction: OnyxEntry<Transaction>;
    policy: OnyxEntry<Policy>;
    submitWaypoints: () => void;

    /** Whether the distance is being saved, which shows a spinner on Save. Next on a new expense is fast and doesn't pass it. */
    isSaving?: boolean;

    buttonText: string;
    errorState: ErrorState;
    loadingState: LoadingState;

    /** The state of the transaction being rendered, used to persist route selection to the correct Onyx key */
    transactionState: TransactionStateType;

    /** Navigates to the "reuse prior route" page. The "Reuse route" button is hidden when omitted. */
    navigateToReuseRoutePage?: () => void;
};

function DistanceMapTabContent({
    waypointItems,
    waypoints,
    extractKey,
    updateWaypoints,
    scrollViewRef,
    renderItem,
    navigateToWaypointEditPage,
    transaction,
    policy,
    submitWaypoints,
    isSaving = false,
    buttonText,
    errorState,
    loadingState,
    transactionState,
    navigateToReuseRoutePage,
}: DistanceMapTabContentProps) {
    const styles = useThemeStyles();
    const isInLandscapeMode = useIsInLandscapeMode();

    const {shouldShowAtLeastTwoDifferentWaypointsError, atLeastTwoDifferentWaypointsError, duplicateWaypointsError, hasRouteError, getError} = errorState;
    const {isOffline, isLoadingRoute, shouldFetchRoute, isLoading} = loadingState;
    const hasError = (shouldShowAtLeastTwoDifferentWaypointsError && atLeastTwoDifferentWaypointsError) || duplicateWaypointsError || hasRouteError;

    return (
        <View style={[styles.flex1, isInLandscapeMode && styles.flexRow]}>
            {isInLandscapeMode && (
                <View style={styles.flex1}>
                    <DistanceRequestFooter
                        waypoints={waypoints}
                        navigateToWaypointEditPage={navigateToWaypointEditPage}
                        transaction={transaction}
                        policy={policy}
                        mapContainerStyle={{minHeight: undefined}}
                        transactionState={transactionState}
                        navigateToReuseRoutePage={navigateToReuseRoutePage}
                    />
                </View>
            )}
            <View style={[styles.flex1, isInLandscapeMode && styles.pl2]}>
                <DraggableList
                    data={waypointItems}
                    keyExtractor={extractKey}
                    onDragEnd={updateWaypoints}
                    ref={scrollViewRef}
                    renderItem={renderItem}
                    ListFooterComponent={
                        !isInLandscapeMode ? (
                            <DistanceRequestFooter
                                waypoints={waypoints}
                                navigateToWaypointEditPage={navigateToWaypointEditPage}
                                transaction={transaction}
                                policy={policy}
                                transactionState={transactionState}
                                navigateToReuseRoutePage={navigateToReuseRoutePage}
                            />
                        ) : undefined
                    }
                />
                <View style={[styles.w100, styles.pt2]}>
                    {/* Show error message if there is route error or there are less than 2 routes and user has tried submitting */}
                    {hasError && (
                        <DotIndicatorMessage
                            style={[styles.mh4, styles.mv3]}
                            messages={getError()}
                            type="error"
                        />
                    )}
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        style={[styles.w100, styles.mb5, styles.ph5, styles.flexShrink0]}
                        onPress={submitWaypoints}
                        isLoading={isSaving || (!isOffline && (isLoadingRoute || shouldFetchRoute || isLoading))}
                        sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.DISTANCE_MAP_NEXT_BUTTON}
                    >
                        <Button.KeyboardShortcut allowBubble />
                        <Button.Text>{buttonText}</Button.Text>
                    </Button>
                </View>
            </View>
        </View>
    );
}

DistanceMapTabContent.displayName = 'DistanceMapTabContent';

export default DistanceMapTabContent;
