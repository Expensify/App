import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import ONYXKEYS from '@src/ONYXKEYS';
import type {HomeSuggestions} from '@src/types/onyx';
import type {HomeSuggestionState} from '@src/types/onyx/HomeSuggestions';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function saveHomeSuggestion(homeSuggestions: OnyxEntry<HomeSuggestions>, key: string, state: HomeSuggestionState) {
    const optimisticValue = {[key]: state};
    // The server replaces the whole NVP, so it gets every suggestion
    const value = JSON.stringify({...homeSuggestions, ...optimisticValue});
    // No failure data: reverting would mark a suggestion as new again and send the same request in a loop
    write(
        WRITE_COMMANDS.SET_NAME_VALUE_PAIR,
        {name: ONYXKEYS.NVP_HOME_SUGGESTIONS, value},
        {optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_HOME_SUGGESTIONS, value: optimisticValue}]},
    );
}

/** Starts a 30-day period for a suggestion the user sees */
function startHomeSuggestionPeriod(homeSuggestions: OnyxEntry<HomeSuggestions>, key: string) {
    const state = homeSuggestions?.[key];
    saveHomeSuggestion(homeSuggestions, key, {...state, shownAt: new Date().toISOString(), timesShown: (state?.timesShown ?? 0) + 1});
}

function dismissHomeSuggestion(homeSuggestions: OnyxEntry<HomeSuggestions>, key: string) {
    const state = homeSuggestions?.[key];
    const now = new Date().toISOString();
    saveHomeSuggestion(homeSuggestions, key, {shownAt: now, timesShown: 1, ...state, dismissedAt: now});
}

export {startHomeSuggestionPeriod, dismissHomeSuggestion};
