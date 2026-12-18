import useCardFeedErrors from '@hooks/useCardFeedErrors';
import useEnvironment from '@hooks/useEnvironment';
import useOnyx from '@hooks/useOnyx';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useViolationTranslations from '@hooks/useViolationTranslations';

import {getBrokenConnectionUrlToFixPersonalCard} from '@libs/CardUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import type {ViolationFixerCardData} from '@pages/ViolationFixer/useViolationFixerCardData';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {TransactionViolation} from '@src/types/onyx';

/** Translates a fix's violations into the messages its row shows, one per violation, worded as on the full expense. */
function useViolationMessages(violations: TransactionViolation[], {transaction, policy}: ViolationFixerCardData, isMarkAsCash = false): string[] {
    const {environmentURL} = useEnvironment();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {personalCardsWithBrokenConnection} = useCardFeedErrors();
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${getNonEmptyStringOnyxID(policy?.id)}`);
    const companyCardPageURL = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policy?.id)}`;
    const connectionLink = getBrokenConnectionUrlToFixPersonalCard(personalCardsWithBrokenConnection, environmentURL, buildDynamicRoute);

    const translations = useViolationTranslations(violations, {
        companyCardPageURL,
        connectionLink,
        isMarkAsCash,
        routeDistanceMeters: transaction?.comment?.customUnit?.routeDistanceMeters,
        distanceUnit: transaction?.comment?.customUnit?.distanceUnit,
        policyVendors,
        transactionCurrency: transaction?.currency,
    });
    return translations.map(({message}) => message);
}

export default useViolationMessages;
