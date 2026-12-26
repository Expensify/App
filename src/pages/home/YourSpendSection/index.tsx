/**
 * Home's spend slot: a "Reimbursements" section for money the member is out of pocket for, followed by a
 * "Company cards" section for company card spend. Both read one shared data hook, so they render together.
 */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import React from 'react';

import type {YourSpendRowState} from './useYourSpendData';

import CardStat from './CardStat';
import CombinedSpendSection from './CombinedSpendSection';
import {SPEND_SECTION_CARD_LIMIT} from './const';
import {buildCardsViewAllQuery} from './queries';
import SpendSectionContainer from './SpendSectionContainer';
import SpendStatGrid from './SpendStatGrid';
import TotalStat from './TotalStat';
import {useYourSpendData, YOUR_SPEND_ROW_STATE} from './useYourSpendData';

function isTotalVisible(state: YourSpendRowState) {
    return state === YOUR_SPEND_ROW_STATE.LOADING || state === YOUR_SPEND_ROW_STATE.READY;
}

function YourSpendSection() {
    const {approvalRowState, approvalTotals, paymentRowState, paymentTotals, cardRows, awaitingApprovalQuery, repaidLast30DaysQuery, isApprovalStale, isPaymentStale} = useYourSpendData();
    const {accountID} = useCurrentUserPersonalDetails();
    const {translate} = useLocalize();

    const personalCardRows = cardRows.filter((cardRow) => cardRow.isReimbursement);
    const companyCardRows = cardRows.filter((cardRow) => !cardRow.isReimbursement);

    const isApprovalVisible = isTotalVisible(approvalRowState);
    const isPaymentVisible = isTotalVisible(paymentRowState);
    const isReimbursementsVisible = isApprovalVisible || isPaymentVisible || personalCardRows.length > 0;

    const totalStats = [];
    if (isApprovalVisible) {
        totalStats.push(
            <TotalStat
                key="approval"
                id="approval"
                state={approvalRowState}
                totals={approvalTotals}
                label={translate('homePage.yourSpend.awaitingApproval')}
                isStale={isApprovalStale}
                query={awaitingApprovalQuery}
                sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SPEND_AWAITING_APPROVAL_ROW}
            />,
        );
    }
    if (isPaymentVisible) {
        totalStats.push(
            <TotalStat
                key="payment"
                id="payment"
                state={paymentRowState}
                totals={paymentTotals}
                label={translate('homePage.yourSpend.repaidLast30Days')}
                isStale={isPaymentStale}
                query={repaidLast30DaysQuery}
                sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SPEND_REPAID_ROW}
            />,
        );
    }

    const renderCardStats = (rows: typeof cardRows) =>
        rows.slice(0, SPEND_SECTION_CARD_LIMIT).map((cardRow) => (
            <CardStat
                key={cardRow.cardID}
                cardRow={cardRow}
            />
        ));

    const personalCardStats = renderCardStats(personalCardRows);
    const companyCardStats = renderCardStats(companyCardRows);
    const reimbursementStats = [...totalStats, ...personalCardStats];
    const [reimbursementsStat] = reimbursementStats;
    const [companyCardStat] = companyCardStats;

    // One stat on each side would leave two mostly empty cards, so they share one.
    if (reimbursementStats.length === 1 && companyCardStats.length === 1 && reimbursementsStat && companyCardStat) {
        return (
            <CombinedSpendSection
                reimbursementsTitle={translate('homePage.yourSpend.reimbursementsTitle')}
                companyTitle={translate('homePage.yourSpend.companySpendTitle')}
                stats={[reimbursementsStat, companyCardStat]}
            />
        );
    }

    return (
        <>
            {isReimbursementsVisible && (
                <SpendSectionContainer
                    testID="reimbursements-section"
                    title={translate('homePage.yourSpend.reimbursementsTitle')}
                    viewAll={
                        personalCardRows.length > SPEND_SECTION_CARD_LIMIT
                            ? {
                                  query: buildCardsViewAllQuery(
                                      accountID,
                                      personalCardRows.map((cardRow) => cardRow.cardID),
                                      true,
                                  ),
                                  menuSentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.REIMBURSEMENTS_OVERFLOW_MENU,
                                  viewAllSentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.REIMBURSEMENTS_OVERFLOW_MENU_VIEW_ALL,
                              }
                            : undefined
                    }
                >
                    <SpendStatGrid
                        totals={totalStats}
                        cards={personalCardStats}
                    />
                </SpendSectionContainer>
            )}
            {companyCardRows.length > 0 && (
                <SpendSectionContainer
                    testID="company-spend-section"
                    title={translate('homePage.yourSpend.companySpendTitle')}
                    viewAll={
                        companyCardRows.length > SPEND_SECTION_CARD_LIMIT
                            ? {
                                  query: buildCardsViewAllQuery(
                                      accountID,
                                      companyCardRows.map((cardRow) => cardRow.cardID),
                                      false,
                                  ),
                                  menuSentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.COMPANY_SPEND_OVERFLOW_MENU,
                                  viewAllSentryLabel: CONST.SENTRY_LABEL.HOME_PAGE.COMPANY_SPEND_OVERFLOW_MENU_VIEW_ALL,
                              }
                            : undefined
                    }
                >
                    <SpendStatGrid cards={companyCardStats} />
                </SpendSectionContainer>
            )}
        </>
    );
}

export default YourSpendSection;
