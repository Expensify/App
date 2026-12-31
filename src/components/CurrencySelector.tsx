import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {ComponentRef, ForwardedRef} from 'react';
import type {View} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';

import MenuItem from './MenuItem';

type CurrencySelectorProps = {
    /** Form error text. e.g when no currency is selected */
    errorText?: string;

    /** Callback called when the currency changes. */
    onInputChange?: (value?: string, key?: string) => void;

    /** Current selected currency  */
    value?: string;

    /** inputID used by the Form component */
    // eslint-disable-next-line hosted/no-unused-prop-types
    inputID: string;

    /** Callback to call when the picker modal is dismissed */
    onBlur?: () => void;

    /** When true, opens the workspace confirmation currency selector dynamic route. */
    useWorkspaceConfirmationCurrencySelector?: boolean;

    /** Label for the input */
    label?: string;

    /** Whether to show currency symbol in the title */
    shouldShowCurrencySymbol?: boolean;

    ref: ForwardedRef<ComponentRef<typeof View>>;
};

function CurrencySelector({
    errorText = '',
    value: currency,
    onInputChange = () => {},
    onBlur,
    useWorkspaceConfirmationCurrencySelector = false,
    label,
    shouldShowCurrencySymbol = false,
    ref,
}: CurrencySelectorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {getCurrencySymbol} = useCurrencyListActions();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const currencyTitleDescStyle = currency && !shouldShowCurrencySymbol ? styles.textNormal : null;
    const name = label ?? translate('common.currency');
    const value = shouldShowCurrencySymbol && currency ? `${currency} - ${getCurrencySymbol(currency)}` : currency;

    const didOpenCurrencySelector = useRef(false);
    const isFocused = useIsFocused();

    useEffect(() => {
        if (!isFocused || !didOpenCurrencySelector.current) {
            return;
        }
        didOpenCurrencySelector.current = false;
        onBlur?.();
    }, [isFocused, onBlur]);

    useEffect(() => {
        // This will cause the form to revalidate and remove any error related to currency
        onInputChange(currency);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currency]);

    return (
        <MenuItem.Root
            sentryLabel={CONST.SENTRY_LABEL.CURRENCY_SELECTOR.OPEN}
            ref={ref}
            onPress={() => {
                callIfAuthenticated(() => {
                    didOpenCurrencySelector.current = true;
                    if (useWorkspaceConfirmationCurrencySelector) {
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION_CURRENCY.path));
                        return;
                    }
                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PAYMENT_CARD_CURRENCY_SELECTOR.path));
                }, session)();
            }}
        >
            <MenuItem.Row>
                <MenuItem.Content>
                    {value ? (
                        <>
                            <MenuItem.FieldName style={currencyTitleDescStyle}>{name}</MenuItem.FieldName>
                            <MenuItem.FieldValue>{value}</MenuItem.FieldValue>
                        </>
                    ) : (
                        <MenuItem.FieldNamePlaceholder>{name}</MenuItem.FieldNamePlaceholder>
                    )}
                </MenuItem.Content>
                <MenuItem.Trailing>
                    {!!errorText && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
            {!!errorText && (
                <MenuItem.HelpText
                    isError
                    message={errorText}
                />
            )}
        </MenuItem.Root>
    );
}

export default CurrencySelector;
