/** Owns popup persistence, including retained/hidden editor lifetimes and failed retries. */
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useLocalize from '@hooks/useLocalize';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import Growl from '@libs/Growl';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import {useLayoutEffect, useRef} from 'react';

import useSearchSubmission from './useSearchSubmission';

type FilterUpdate<T> = (values: T, isCurrent?: () => boolean) => Promise<AppliedSearchResult> | void;

function completeFilterUpdate(result: Promise<AppliedSearchResult> | void, complete: () => void) {
    if (!result) {
        complete();
        return;
    }
    return result.then((outcome) => {
        if (outcome.status !== 'applied' || !outcome.isCurrent()) {
            return;
        }
        complete();
    });
}

function useFilterPopupSubmission<T>(onSubmit: FilterUpdate<T>, identity: string, isActive = true) {
    const {appliedSearchScope, appliedSearchView} = useSearchQueryContext();
    const {translate} = useLocalize();
    const {startSubmission, invalidateSubmission} = useSearchSubmission(JSON.stringify([appliedSearchScope, appliedSearchView, identity, isActive]));
    const completion = useRef<() => boolean>(() => true);
    const active = useRef(isActive);
    useLayoutEffect(() => {
        active.current = isActive;
    }, [isActive]);

    function submit(values: T): Promise<AppliedSearchResult> | void {
        const isCurrent = startSubmission();
        completion.current = isCurrent;
        if (!active.current) {
            return Promise.resolve({status: 'superseded', isCurrent: () => false});
        }
        const fail = (error: unknown): AppliedSearchResult => {
            if (!isCurrent()) {
                return {status: 'superseded', isCurrent};
            }
            Log.warn('Unable to apply Search popup filters', {error: String(error)});
            Growl.error({bodyText: translate('common.genericErrorMessage'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return {status: 'failed', isCurrent};
        };
        try {
            const result = onSubmit(values, isCurrent);
            if (!result) {
                return;
            }
            return result.then<AppliedSearchResult, AppliedSearchResult>((outcome) => {
                const canComplete = () => isCurrent() && outcome.isCurrent();
                if (isCurrent()) {
                    completion.current = canComplete;
                }
                return {status: canComplete() ? outcome.status : 'superseded', isCurrent: canComplete};
            }, fail);
        } catch (error) {
            return Promise.resolve(fail(error));
        }
    }

    return {submit, markDraftChanged: invalidateSubmission, canComplete: () => completion.current()};
}

export default useFilterPopupSubmission;
export {completeFilterUpdate};
export type {FilterUpdate};
