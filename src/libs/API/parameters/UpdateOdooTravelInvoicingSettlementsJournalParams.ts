import type {OdooJournal} from '@src/types/onyx/Policy';

type UpdateOdooTravelInvoicingSettlementsJournalParams = {
    policyID: string;
    travelInvoicingSettlementsJournalID: OdooJournal['id'];
};

export default UpdateOdooTravelInvoicingSettlementsJournalParams;
