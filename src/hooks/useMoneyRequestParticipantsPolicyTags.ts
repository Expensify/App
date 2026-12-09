import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {getMoneyRequestParticipantOptions} from '@libs/actions/IOU/MoneyRequest';
import type {OptionData} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ParticipantsPolicyTags, PersonalDetailsList, Policy, Report} from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {Participant} from '@src/types/onyx/IOU';

/**
 * Resolves the participants for a money request and derives the policy tags for each participant's policy.
 * Combines `getMoneyRequestParticipantOptions` with `useParticipantsPolicyTags` so distance-request call sites can
 * read reactive participant policy tags from Onyx instead of the deprecated `buildParticipantsPolicyTags` helper.
 */
import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxEntry} from 'react-native-onyx';

import useAccountIDToNameMap from './useAccountIDToNameMap';
import {useCurrencyListActions} from './useCurrencyList';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useParticipantsPolicyTags from './useParticipantsPolicyTags';

type UseMoneyRequestParticipantsPolicyTagsParams = {
    dateFnsLocale: DateFnsLocale | undefined;
    currentUserAccountID: number;
    report: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    conciergeReportID: string | undefined;
    isArchived: boolean | undefined;
    reportAttributesDerived: ReportAttributesDerivedValue['reports'] | undefined;
    reportDraft: OnyxEntry<Report> | undefined;
    translate: LocaleContextProps['translate'];
};

type UseMoneyRequestParticipantsPolicyTagsResult = {
    participants: Array<Participant | OptionData>;
    participantsPolicyTags: ParticipantsPolicyTags;
};

function useMoneyRequestParticipantsPolicyTags({
    currentUserAccountID,
    report,
    policy,
    personalDetails,
    conciergeReportID,
    isArchived,
    reportAttributesDerived,
    reportDraft,
    translate,
    dateFnsLocale,
}: UseMoneyRequestParticipantsPolicyTagsParams): UseMoneyRequestParticipantsPolicyTagsResult {
    const {convertToDisplayString} = useCurrencyListActions();
    const {formatPhoneNumber} = useLocalize();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const accountIDToName = useAccountIDToNameMap();
    const participants = getMoneyRequestParticipantOptions({
        currentUserAccountID,
        report,
        policy,
        personalDetails,
        conciergeReportID,
        privateIsArchived: isArchived,
        rules,
        reportAttributesDerived,
        reportDraft,
        translate,
        convertToDisplayString,
        dateFnsLocale,
        formatPhoneNumber,
        accountIDToName,
    });
    const participantsPolicyTags = useParticipantsPolicyTags(participants);

    return {participants, participantsPolicyTags};
}

export default useMoneyRequestParticipantsPolicyTags;
