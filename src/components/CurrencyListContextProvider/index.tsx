import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {convertToDisplayStringForLocale, convertToDisplayStringWithoutCurrencyForLocale} from '@libs/CurrencyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CurrencyList} from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import React, {createContext} from 'react';

import type {CurrencyListActionsContextType, CurrencyListStateContextType} from './types';

import {defaultCurrencyListActionsContextValue, defaultCurrencyListStateContextValue} from './default';

const CurrencyListStateContext = createContext<CurrencyListStateContextType>(defaultCurrencyListStateContextValue);
const CurrencyListActionsContext = createContext<CurrencyListActionsContextType>(defaultCurrencyListActionsContextValue);

function CurrencyListContextProvider({children}: React.PropsWithChildren) {
    const [currencyList = getEmptyObject<CurrencyList>()] = useOnyx(ONYXKEYS.CURRENCY_LIST);
    const {preferredLocale} = useLocalize();

    const getCurrencySymbol = (currencyCode: string): string | undefined => {
        return currencyList[currencyCode]?.symbol;
    };

    const getCurrencyDecimals = (currencyCode: string | undefined): number => {
        const decimals = currencyList[currencyCode ?? '']?.decimals;
        return decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;
    };

    const convertToDisplayString = (amountInCents: number | undefined, currencyCode: string | undefined): string =>
        convertToDisplayStringForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals);

    const convertToDisplayStringWithoutCurrency = (amountInCents: number, currencyCode: string = CONST.CURRENCY.USD): string =>
        convertToDisplayStringWithoutCurrencyForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals);

    const stateValue: CurrencyListStateContextType = {
        currencyList,
    };

    const actionsValue: CurrencyListActionsContextType = {
        getCurrencySymbol,
        getCurrencyDecimals,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
    };

    return (
        <CurrencyListStateContext.Provider value={stateValue}>
            <CurrencyListActionsContext.Provider value={actionsValue}>{children}</CurrencyListActionsContext.Provider>
        </CurrencyListStateContext.Provider>
    );
}

export {CurrencyListContextProvider, CurrencyListStateContext, CurrencyListActionsContext};
export type {CurrencyListActionsContextType, CurrencyListStateContextType} from './types';
