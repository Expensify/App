import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {Section} from '@components/SelectionList/SelectionListWithSections/types';

import CONST from '@src/CONST';
import type {Policy, Report, Transaction} from '@src/types/onyx';
import type {CustomUnit, Rate} from '@src/types/onyx/Policy';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxEntry} from 'react-native-onyx';

import {addDays, differenceInDays, differenceInMinutes, format, isSameDay, isValid, startOfDay} from 'date-fns';
import lodashSortBy from 'lodash/sortBy';

import type {OptionTree} from './OptionsListUtils';

import DateUtils from './DateUtils';
import {getAvailablePerDiemRate} from './PolicyPerDiemUtils';
import {getPerDiemCustomUnit, isPerDiemEnabled} from './PolicyUtils';
import {isPolicyExpenseChat} from './ReportUtils';
import tokenizedSearch from './tokenizedSearch';

/**
 * Returns custom unit ID for the per diem transaction
 */
function getCustomUnitID(report: OnyxEntry<Report>, parentReport: OnyxEntry<Report>, policy: OnyxEntry<Policy>) {
    let customUnitID: string = CONST.CUSTOM_UNITS.FAKE_P2P_ID;
    let category: string | undefined;

    if (isPolicyExpenseChat(report) || isPolicyExpenseChat(parentReport)) {
        // A workspace keeps its per diem unit after per diem is turned off, and that unit has no rates to pick from.
        const perDiemUnit = isPerDiemEnabled(policy) ? getPerDiemCustomUnit(policy) : undefined;
        if (perDiemUnit) {
            customUnitID = perDiemUnit.customUnitID;
            category = perDiemUnit.defaultCategory;
        }
    }
    return {customUnitID, category};
}

type ModifiedOptionTree = OptionTree & {
    currency: string;
};

type DestinationTreeSection = Section<ModifiedOptionTree>;

type Destination = {
    name: string;
    rateID: string;
    currency: string;
    isSelected?: boolean;
};

/**
 * Builds the options for the category tree hierarchy via indents
 *
 * @param options - an initial object array
 * @param options[].enabled - a flag to enable/disable option in a list
 * @param options[].name - a name of an option
 * @param options[].rateID - a rateID of an option
 */
function getDestinationOptionTree(options: Destination[]): ModifiedOptionTree[] {
    const optionCollection = new Map<string, ModifiedOptionTree>();
    for (const option of Object.values(options)) {
        if (optionCollection.has(option.rateID)) {
            continue;
        }

        optionCollection.set(option.rateID, {
            text: option.name,
            keyForList: option.rateID,
            searchText: option.name,
            tooltipText: option.name,
            isDisabled: false,
            isSelected: !!option.isSelected,
            currency: option.currency,
        });
    }

    return Array.from(optionCollection.values());
}

/**
 * Builds the section list for destinations
 */
function getDestinationListSections({
    destinations,
    searchValue,
    selectedOptions = [],
    recentlyUsedDestinations = [],
    maxRecentReportsToShow = CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW,
    translate,
}: {
    destinations: Rate[];
    selectedOptions?: Destination[];
    searchValue?: string;
    recentlyUsedDestinations?: string[];
    maxRecentReportsToShow?: number;
    translate: LocalizedTranslate;
}): DestinationTreeSection[] {
    const sortedDestinations: Destination[] = lodashSortBy(destinations, 'name').map((rate) => ({
        name: rate.name ?? '',
        rateID: rate.customUnitRateID,
        currency: rate.currency ?? CONST.CURRENCY.USD,
    }));
    const destinationSections: DestinationTreeSection[] = [];

    if (searchValue) {
        const searchDestinations: Destination[] = tokenizedSearch(sortedDestinations, searchValue, (destination) => [destination.name]).map((destination) => ({
            ...destination,
            isSelected: selectedOptions.some((selectedOption) => selectedOption.rateID === destination.rateID),
        }));

        const data = getDestinationOptionTree(searchDestinations);
        destinationSections.push({
            // "Search" section
            title: '',
            data,
            sectionIndex: 0,
        });

        return destinationSections;
    }

    if (selectedOptions.length > 0) {
        const data = getDestinationOptionTree(selectedOptions);
        destinationSections.push({
            // "Selected" section
            title: '',
            data,
            sectionIndex: 1,
        });
    }

    const selectedOptionRateIDs = new Set(selectedOptions.map((selectedOption) => selectedOption.rateID));

    if (sortedDestinations.length < CONST.STANDARD_LIST_ITEM_LIMIT) {
        const filteredNonSelectedDestinations = sortedDestinations.filter(({rateID}) => !selectedOptionRateIDs.has(rateID));
        if (filteredNonSelectedDestinations.length === 0) {
            return destinationSections;
        }
        const data = getDestinationOptionTree(filteredNonSelectedDestinations);
        destinationSections.push({
            // "All" section when items amount less than the threshold
            title: '',
            data,
            sectionIndex: 2,
        });

        return destinationSections;
    }

    const filteredRecentlyUsedDestinations = sortedDestinations.filter(({rateID}) => recentlyUsedDestinations.includes(rateID) && !selectedOptionRateIDs.has(rateID));

    if (filteredRecentlyUsedDestinations.length > 0) {
        const cutRecentlyUsedDestinations = filteredRecentlyUsedDestinations.slice(0, maxRecentReportsToShow);

        const data = getDestinationOptionTree(cutRecentlyUsedDestinations);
        destinationSections.push({
            // "Recent" section
            title: translate('common.recent'),
            data,
            sectionIndex: 3,
        });
    }

    const data = getDestinationOptionTree(sortedDestinations);
    destinationSections.push({
        // "All" section when items amount more than the threshold
        title: translate('common.all'),
        data,
        sectionIndex: 4,
    });

    return destinationSections;
}

function getDestinationForDisplay(customUnit: CustomUnit | undefined, transaction: OnyxEntry<Pick<Transaction, 'comment'>>) {
    const customUnitRateID = transaction?.comment?.customUnit?.customUnitRateID;
    if (!customUnitRateID) {
        return '';
    }
    const selectedDestination = customUnit?.rates?.[customUnitRateID];
    return selectedDestination?.name ?? '';
}

function getSubratesFields(customUnit: CustomUnit | undefined, transaction: OnyxEntry<Pick<Transaction, 'comment'>>) {
    const customUnitRateID = transaction?.comment?.customUnit?.customUnitRateID;
    // The form shows an empty subrate row before a destination is picked, so the user can see it is still to fill in.
    if (!customUnitRateID) {
        return [undefined];
    }
    const selectedDestination = getAvailablePerDiemRate(customUnit?.rates?.[customUnitRateID]);
    const currentSubrates = transaction?.comment?.customUnit?.subRates ?? [];
    const currentSubrateIDs = new Set(currentSubrates.map(({id}) => id));
    const hasAvailableSubrate = selectedDestination?.subRates?.some(({id}) => !currentSubrateIDs.has(id));
    if (!hasAvailableSubrate) {
        return currentSubrates;
    }
    return [...currentSubrates, undefined];
}

type Subrate = {
    /** Key of the sub rate */
    key?: string;

    /** ID of the custom unit sub rate */
    id: string;

    /** Custom unit amount */
    quantity: number;

    /** Custom unit name */
    name: string;

    /** Custom unit rate */
    rate?: number;
};

function getSubratesForDisplay(subrate: Subrate | undefined, qtyText: string) {
    if (!subrate) {
        return undefined;
    }
    return `${subrate.name}, ${qtyText}: ${subrate.quantity}`;
}

/**
 * Formats a per-diem start or end time for display, e.g. 11:10 PM, 05/16/2023, with the date in the language's own
 * numeric order, such as 23:10, 16.05.2023 in German. Returns '' when the date can't be read.
 */
function formatPerDiemDateTime(dateTimeString: string, dateFnsLocale: DateFnsLocale | undefined): string {
    if (!dateTimeString) {
        return '';
    }
    const date = new Date(dateTimeString);
    if (!isValid(date)) {
        return '';
    }
    return `${format(date, CONST.DATE.LOCAL_TIME_FORMAT, {locale: dateFnsLocale})}, ${DateUtils.formatToNumericDateWithYear(date, dateFnsLocale)}`;
}

function getTimeForDisplay(transaction: OnyxEntry<Pick<Transaction, 'comment'>>, dateFnsLocale: DateFnsLocale | undefined) {
    const customUnitRateDate = transaction?.comment?.customUnit?.attributes?.dates ?? {start: '', end: ''};
    return `${formatPerDiemDateTime(customUnitRateDate.start, dateFnsLocale)} - ${formatPerDiemDateTime(customUnitRateDate.end, dateFnsLocale)}`;
}

function getTimeDifferenceIntervals(transaction: OnyxEntry<Pick<Transaction, 'comment'>>) {
    const customUnitRateDate = transaction?.comment?.customUnit?.attributes?.dates ?? {start: '', end: ''};
    const startDate = new Date(customUnitRateDate.start);
    const endDate = new Date(customUnitRateDate.end);

    if (isSameDay(startDate, endDate)) {
        const hourDiff = differenceInMinutes(endDate, startDate) / 60;
        return {
            firstDay: hourDiff,
            tripDays: 0,
            lastDay: undefined,
        };
    }

    const firstDayDiff = differenceInMinutes(startOfDay(addDays(startDate, 1)), startDate);
    const tripDaysDiff = differenceInDays(startOfDay(endDate), startOfDay(addDays(startDate, 1)));
    const lastDayDiff = differenceInMinutes(endDate, startOfDay(endDate));
    return {
        firstDay: firstDayDiff === 1440 ? undefined : firstDayDiff / 60,
        tripDays: firstDayDiff === 1440 ? tripDaysDiff + 1 : tripDaysDiff,
        lastDay: lastDayDiff === 0 ? undefined : lastDayDiff / 60,
    };
}

export type {Destination, DestinationTreeSection};

export {getCustomUnitID, getDestinationListSections, getDestinationForDisplay, getSubratesFields, getSubratesForDisplay, getTimeForDisplay, getTimeDifferenceIntervals};
