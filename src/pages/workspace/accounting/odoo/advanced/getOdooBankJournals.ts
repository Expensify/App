/**
 * Picks the Odoo journals the Advanced settings list. Bill payments and settlements both post to a bank journal's
 * outstanding payments account, so only bank journals are offered.
 */
import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooJournal} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * @param currency - when set, only journals in this currency are listed. A journal without its own currency uses the
 * company currency.
 */
function getOdooBankJournals(policy: OnyxEntry<Policy>, currency?: string): OdooJournal[] {
    const odooData = policy?.connections?.odoo?.data;
    const companyCurrency = odooData?.subsidiaries?.find((subsidiary) => subsidiary.id === policy?.connections?.odoo?.config?.subsidiaryID)?.currency;

    return (odooData?.journals ?? []).filter((journal) => journal.type === CONST.ODOO_JOURNAL_TYPE.BANK && (!currency || (journal.currency ?? companyCurrency) === currency));
}

export default getOdooBankJournals;
