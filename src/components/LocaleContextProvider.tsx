import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import getCollator from '@libs/CollatorUtils';
import DateUtils from '@libs/DateUtils';
import {fromLocaleDigit as fromLocaleDigitLocaleDigitUtils, toLocaleDigit as toLocaleDigitLocaleDigitUtils, toLocaleOrdinal as toLocaleOrdinalLocaleDigitUtils} from '@libs/LocaleDigitUtils';
import {formatPhoneNumberWithCountryCode} from '@libs/LocalePhoneNumber';
import {getDevicePreferredLocale, translate as translateLocalize} from '@libs/Localize';
import {format} from '@libs/NumberFormatUtils';

import {setLocale} from '@userActions/App';

import CONST from '@src/CONST';
import {isSupportedLocale} from '@src/CONST/LOCALES';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type Locale from '@src/types/onyx/Locale';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import {format as formatDate} from 'date-fns';
import React, {useEffect, useState} from 'react';

import type {LocaleContextProps, LocalizedTranslate} from './LocaleContext';

import LocaleContext from './LocaleContext';

type LocaleContextProviderProps = {
    children: React.ReactNode;
};

const ORDINAL_TRANSLATION_KEYS = [
    'workflowsPage.frequencies.ordinals.1',
    'workflowsPage.frequencies.ordinals.2',
    'workflowsPage.frequencies.ordinals.3',
    'workflowsPage.frequencies.ordinals.4',
    'workflowsPage.frequencies.ordinals.5',
    'workflowsPage.frequencies.ordinals.6',
    'workflowsPage.frequencies.ordinals.7',
    'workflowsPage.frequencies.ordinals.8',
    'workflowsPage.frequencies.ordinals.9',
    'workflowsPage.frequencies.ordinals.10',
] as const;

function LocaleContextProvider({children}: LocaleContextProviderProps) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [areTranslationsLoading = true] = useOnyx(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING);
    const [countryCodeByIP = 1] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [nvpPreferredLocale, nvpPreferredLocaleMetadata] = useOnyx(ONYXKEYS.NVP_PREFERRED_LOCALE);
    const [currentLocale, setCurrentLocale] = useState<Locale | undefined>(() => IntlStore.getCurrentLocale());

    let localeToApply: Locale | undefined;
    if (!isLoadingOnyxValue(nvpPreferredLocaleMetadata)) {
        if (nvpPreferredLocale && isSupportedLocale(nvpPreferredLocale)) {
            localeToApply = nvpPreferredLocale;
        } else {
            const deviceLocale = getDevicePreferredLocale();
            localeToApply = isSupportedLocale(deviceLocale) ? deviceLocale : CONST.LOCALES.DEFAULT;
        }
    }

    useEffect(() => {
        if (!localeToApply) {
            return;
        }

        IntlStore.load(localeToApply);
        setLocale(localeToApply, nvpPreferredLocale);
    }, [localeToApply, nvpPreferredLocale]);

    // Sync currentLocale from IntlStore after translations finish loading.
    // IntlStore.currentLocale is external mutable state that React can't track,
    // so we use this effect to explicitly update React state when it changes.
    useEffect(() => {
        if (areTranslationsLoading) {
            return;
        }

        const locale = IntlStore.getCurrentLocale();
        if (!locale) {
            return;
        }

        setCurrentLocale(locale);
    }, [areTranslationsLoading]);

    const selectedTimezone = currentUserPersonalDetails?.timezone?.selected;
    const effectiveTimezone = selectedTimezone ?? CONST.DEFAULT_TIME_ZONE.selected;
    const collator = getCollator(currentLocale);

    const translate: LocaleContextProps['translate'] = (path, ...parameters) => translateLocalize(currentLocale, path, ...parameters);

    const numberFormat: LocaleContextProps['numberFormat'] = (number, options) => format(currentLocale, number, options);

    const getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'] = (datetime, currentSelectedTimezone) =>
        DateUtils.getLocalDateFromDatetime(currentLocale, currentSelectedTimezone ?? effectiveTimezone, datetime);

    const datetimeToRelative: LocaleContextProps['datetimeToRelative'] = (datetime) => DateUtils.datetimeToRelative(currentLocale, datetime, effectiveTimezone);

    const datetimeToCalendarTime: LocaleContextProps['datetimeToCalendarTime'] = (datetime, includeTimezone, isLowercase = false) =>
        DateUtils.datetimeToCalendarTime(currentLocale, datetime, effectiveTimezone, includeTimezone, isLowercase);

    const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => formatPhoneNumberWithCountryCode(phoneNumber, countryCodeByIP);

    const toLocaleDigit: LocaleContextProps['toLocaleDigit'] = (digit) => toLocaleDigitLocaleDigitUtils(currentLocale, digit);

    const toLocaleOrdinal: LocaleContextProps['toLocaleOrdinal'] = (number) => toLocaleOrdinalLocaleDigitUtils(currentLocale, number);

    const toLocaleOrdinalWithWords: LocaleContextProps['toLocaleOrdinalWithWords'] = (number) => {
        const ordinalKey = Number.isInteger(number) && number >= 1 ? ORDINAL_TRANSLATION_KEYS.at(number - 1) : undefined;
        if (ordinalKey) {
            return translate(ordinalKey);
        }
        return toLocaleOrdinalLocaleDigitUtils(currentLocale, number);
    };

    const fromLocaleDigit: LocaleContextProps['fromLocaleDigit'] = (localeDigit) => fromLocaleDigitLocaleDigitUtils(currentLocale, localeDigit);

    const localeCompare: LocaleContextProps['localeCompare'] = (a, b) => collator.compare(a, b);

    const dateFnsLocale = IntlStore.getDateFnsLocale(currentLocale);

    const formatTravelDate: LocaleContextProps['formatTravelDate'] = (datetime) => {
        const date = new Date(datetime);
        const formattedDate = formatDate(date, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, {locale: dateFnsLocale});
        const formattedHour = formatDate(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale});
        const at = translateLocalize(currentLocale, 'common.conjunctionAt');
        return `${formattedDate} ${at} ${formattedHour}`;
    };

    const contextValue: LocaleContextProps = {
        translate,
        numberFormat,
        getLocalDateFromDatetime,
        datetimeToRelative,
        datetimeToCalendarTime,
        formatPhoneNumber,
        toLocaleDigit,
        toLocaleOrdinal,
        toLocaleOrdinalWithWords,
        fromLocaleDigit,
        localeCompare,
        formatTravelDate,
        preferredLocale: currentLocale,
        dateFnsLocale,
    };

    // eslint-disable-next-line rulesdir/context-provider-split-values
    return <LocaleContext.Provider value={contextValue}>{children}</LocaleContext.Provider>;
}

export {LocaleContext, LocaleContextProvider};

export type {LocaleContextProps, LocalizedTranslate};
