import useOnyx from '@hooks/useOnyx';

import {getKeyForRule} from '@libs/ExpenseRuleUtils';

import Navigation from '@navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ExpenseRule} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import React from 'react';

type RuleNotFoundPageWrapperProps = {
    children: React.ReactNode;
    hash?: string;
    shouldPreventShow?: boolean;
};

function RuleNotFoundPageWrapper({children, hash, shouldPreventShow}: RuleNotFoundPageWrapperProps) {
    const [expenseRules = getEmptyArray<ExpenseRule>()] = useOnyx(ONYXKEYS.NVP_EXPENSE_RULES);
    const doesRuleExist = !!hash && expenseRules.some((rule) => getKeyForRule(rule) === hash);

    const shouldShowNotFoundPage = !!hash && !doesRuleExist;

    if (!shouldPreventShow && shouldShowNotFoundPage) {
        return (
            <NotFoundPage
                onBackButtonPress={() => {
                    Navigation.goBack(ROUTES.SETTINGS_RULES);
                }}
                shouldShowBackButton
                shouldShowOfflineIndicator={false}
            />
        );
    }

    return children;
}

export default RuleNotFoundPageWrapper;
