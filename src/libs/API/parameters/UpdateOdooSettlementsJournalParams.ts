import type {OdooJournal} from '@src/types/onyx/Policy';

type UpdateOdooSettlementsJournalParams = {
    policyID: string;
    settlementsJournalID: OdooJournal['id'];
};

export default UpdateOdooSettlementsJournalParams;
