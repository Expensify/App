import Badge from '@components/Badge';
import DropdownFieldRow from '@components/DropdownFieldRow';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getDestinationForDisplay, getSubratesFields, getSubratesForDisplay, getTimeDifferenceIntervals, getTimeForDisplay} from '@libs/PerDiemRequestUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {CustomUnit} from '@src/types/onyx/Policy';

import type {ComponentRef, RefObject} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import ExpenseFieldContainer from './ExpenseFieldContainer';

type PerDiemFieldsProps = {
    perDiemCustomUnit: CustomUnit | undefined;
    transaction: OnyxEntry<Pick<OnyxTypes.Transaction, 'comment'>>;
    isReadOnly: boolean;
    didConfirm: boolean;
    transactionID: string | undefined;
    shouldDisplayFieldError: boolean;
    formError: string;

    /** The destination entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    destinationError?: TranslationPaths;

    /** Attached to the destination row, so a blocked confirm can scroll to it */
    destinationViewRef?: RefObject<ComponentRef<typeof View> | null>;
};

function PerDiemFields({
    perDiemCustomUnit,
    transaction,
    isReadOnly,
    didConfirm,
    transactionID,
    shouldDisplayFieldError,
    formError,
    destinationError,
    destinationViewRef,
}: PerDiemFieldsProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Stopwatch', 'CalendarSolid']);

    const hasDestination = !!transaction?.comment?.customUnit?.customUnitRateID;
    const subRates = getSubratesFields(perDiemCustomUnit, transaction);
    const shouldDisplaySubrateError = (shouldDisplayFieldError || formError === 'iou.error.invalidSubrateLength') && (subRates.length === 0 || (subRates.length === 1 && !subRates.at(0)));

    const subRateFields = subRates.map((field, index) => (
        <ExpenseFieldContainer key={`${translate('common.subrate')}${field?.key ?? index}`}>
            <DropdownFieldRow
                name={translate('common.subrate')}
                value={getSubratesForDisplay(field, translate('iou.qty'))}
                errorText={index === 0 && shouldDisplaySubrateError ? translate('common.error.fieldRequired') : ''}
                onPress={() => {
                    if (!transactionID) {
                        return;
                    }
                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SUBRATE_EDIT.getRoute(index)));
                }}
                // The subrates come from the destination, so there is nothing to pick until one is chosen.
                isDisabled={didConfirm || !hasDestination}
                isInteractive={!isReadOnly}
                sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.SUBRATE_FIELD}
            />
        </ExpenseFieldContainer>
    ));

    const {firstDay, tripDays, lastDay} = getTimeDifferenceIntervals(transaction);

    // The trip pills share the small button's shape, and sit flush with the fields above them.
    const pillStyles = [styles.buttonSmall, styles.ml0];

    const badgeElements = (() => {
        const badges: React.JSX.Element[] = [];
        if (firstDay) {
            badges.push(
                <Badge
                    key="firstDay"
                    badgeStyles={pillStyles}
                    icon={icons.Stopwatch}
                    text={translate('iou.firstDayText', {count: firstDay})}
                />,
            );
        }
        if (tripDays) {
            badges.push(
                <Badge
                    key="tripDays"
                    badgeStyles={pillStyles}
                    icon={icons.CalendarSolid}
                    text={translate('iou.tripLengthText', {count: tripDays})}
                />,
            );
        }
        if (lastDay) {
            badges.push(
                <Badge
                    key="lastDay"
                    badgeStyles={pillStyles}
                    icon={icons.Stopwatch}
                    text={translate('iou.lastDayText', {count: lastDay})}
                />,
            );
        }
        return badges;
    })();

    return (
        <>
            <View ref={destinationViewRef}>
                <ExpenseFieldContainer>
                    <DropdownFieldRow
                        name={translate('common.destination')}
                        value={getDestinationForDisplay(perDiemCustomUnit, transaction)}
                        errorText={destinationError ? translate(destinationError) : ''}
                        onPress={() => {
                            if (!transactionID) {
                                return;
                            }
                            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESTINATION_EDIT.path));
                        }}
                        isDisabled={didConfirm}
                        isInteractive={!isReadOnly}
                        sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DESTINATION_FIELD}
                    />
                </ExpenseFieldContainer>
            </View>
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('iou.time')}
                    value={getTimeForDisplay(transaction, dateFnsLocale)}
                    numberOfLinesValue={2}
                    onPress={() => {
                        if (!transactionID) {
                            return;
                        }
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TIME_EDIT.path));
                    }}
                    isDisabled={didConfirm}
                    isInteractive={!isReadOnly}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TIME_FIELD}
                />
            </ExpenseFieldContainer>

            {badgeElements.length > 0 && <View style={[styles.flexRow, styles.gap2, styles.justifyContentStart, styles.mh4, styles.mv1, styles.flexWrap]}>{badgeElements}</View>}

            {subRateFields}
        </>
    );
}

export default PerDiemFields;
