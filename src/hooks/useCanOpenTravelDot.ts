/**
 * Whether a travel shortcut can open Expensify Travel directly for the given workspace. When it can't, the shortcut
 * opens the Travel page, which explains what is missing.
 */
// eslint-disable-next-line no-restricted-imports -- TravelDot booking requires a paid workspace
import {hasAcceptedTravelTerms, isPaidGroupPolicy} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {isTravelOptedOutSelector, primaryLoginSelector} from '@src/selectors/Account';
import {emailSelector} from '@src/selectors/Session';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

import useOnyxState from './useOnyxState';

function useCanOpenTravelDot(policy: OnyxEntry<Policy>): boolean {
    return useOnyxState((state) => {
        const account = state[ONYXKEYS.ACCOUNT];
        const primaryContactMethod = primaryLoginSelector(account) ?? emailSelector(state[ONYXKEYS.SESSION]) ?? '';

        if (isTravelOptedOutSelector(account) || !primaryContactMethod || Str.isSMSLogin(primaryContactMethod) || !isPaidGroupPolicy(policy)) {
            return false;
        }

        return hasAcceptedTravelTerms(policy, state[ONYXKEYS.NVP_TRAVEL_SETTINGS]);
    });
}

export default useCanOpenTravelDot;
