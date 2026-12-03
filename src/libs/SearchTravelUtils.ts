/**
 * Validates, normalizes and labels the travel type and travel platform values that Search filters on.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TravelPlatformValue, TravelTypeValue} from '@src/types/form/SearchAdvancedFiltersForm';

const VALID_TRAVEL_TYPES = new Set<string>(Object.values(CONST.SEARCH.TRAVEL_TYPE));
const VALID_TRAVEL_PLATFORMS = new Set<string>(Object.values(CONST.SEARCH.TRAVEL_PLATFORM));

function isTravelTypeValue(value: string): value is TravelTypeValue {
    return VALID_TRAVEL_TYPES.has(value);
}

function isTravelPlatformValue(value: string): value is TravelPlatformValue {
    return VALID_TRAVEL_PLATFORMS.has(value);
}

function buildLowercaseLookup(values: Iterable<string>): Map<string, string> {
    return new Map(Array.from(values, (value) => [value.toLowerCase(), value]));
}

const TRAVEL_TYPES_BY_LOWERCASE = buildLowercaseLookup(VALID_TRAVEL_TYPES);
const TRAVEL_PLATFORMS_BY_LOWERCASE = buildLowercaseLookup(VALID_TRAVEL_PLATFORMS);

/**
 * Returns the stored spelling of a travel type typed in any case, such as `hotelBlock` for `HotelBlock`, or the value unchanged when it isn't one.
 */
function normalizeTravelTypeValue(value: string): string {
    return TRAVEL_TYPES_BY_LOWERCASE.get(value.toLowerCase()) ?? value;
}

/**
 * Returns the stored spelling of a travel platform typed in any case, such as `amexGBT` for `AmexGbt`, or the value unchanged when it isn't one.
 */
function normalizeTravelPlatformValue(value: string): string {
    return TRAVEL_PLATFORMS_BY_LOWERCASE.get(value.toLowerCase()) ?? value;
}

/**
 * Returns the display label for a travel type, or the raw value when it isn't a known travel type.
 */
function getTravelTypeDisplayName(travelType: string, translate: LocalizedTranslate): string {
    return isTravelTypeValue(travelType) ? translate(`search.filters.travelType.${travelType}`) : travelType;
}

/**
 * Returns the display label for a travel platform, or the raw value when it isn't a known travel platform.
 */
function getTravelPlatformDisplayName(travelPlatform: string, translate: LocalizedTranslate): string {
    return isTravelPlatformValue(travelPlatform) ? translate(`search.filters.travelPlatform.${travelPlatform}`) : travelPlatform;
}

export {getTravelPlatformDisplayName, getTravelTypeDisplayName, isTravelPlatformValue, isTravelTypeValue, normalizeTravelPlatformValue, normalizeTravelTypeValue};
