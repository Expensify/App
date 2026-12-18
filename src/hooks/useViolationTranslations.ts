import ViolationsUtils, {filterReceiptViolations} from '@libs/Violations/ViolationsUtils';
import type {ViolationTranslationParams} from '@libs/Violations/ViolationsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, TransactionViolation} from '@src/types/onyx';
import type {ViolationName} from '@src/types/onyx/TransactionViolation';

import type {OnyxEntry} from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';

/** What the messages depend on besides the violation itself. The hook adds the locale, the currency formatter and the card. */
type ViolationTranslationContext = Omit<ViolationTranslationParams, 'violation' | 'translate' | 'dateFnsLocale' | 'convertToDisplayString' | 'card'>;

type ViolationTranslation = {
    name: ViolationName;
    message: string;
};

/**
 * Translates an expense field's violations into the messages shown under it, one per violation. A receipt violation that
 * an itemized receipt violation supersedes is left out.
 */
function useViolationTranslations(violations: TransactionViolation[], context: ViolationTranslationContext): ViolationTranslation[] {
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const filteredViolations = filterReceiptViolations(violations);
    const cardIDs = filteredViolations.map((violation) => violation.data?.cardID);
    // Picks only the cards the violations name, one per violation, so writes to other cards don't re-render the messages.
    const [cards] = useOnyx(ONYXKEYS.CARD_LIST, {
        selector: (cardList: OnyxEntry<CardList>) => (cardIDs.some(Boolean) ? cardIDs.map((cardID) => (cardID ? cardList?.[cardID] : undefined)) : undefined),
    });

    return filteredViolations.map((violation, index) => ({
        name: violation.name,
        message: ViolationsUtils.getViolationTranslation({
            ...context,
            violation,
            translate,
            dateFnsLocale,
            convertToDisplayString,
            card: cards?.[index],
        }),
    }));
}

export default useViolationTranslations;
