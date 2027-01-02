import type {FormOnyxValues} from '@components/Form/types';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import ConfirmationStep from '@components/SubStepForms/ConfirmationStep';
import YesNoStep from '@components/SubStepForms/YesNoStep';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {getLatestErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import type NonUSDPageProps from '@pages/ReimbursementAccount/NonUSD/types';
import getCorpayOwnerDeclarationPayload from '@pages/ReimbursementAccount/NonUSD/utils/getCorpayOwnerDeclarationPayload';
import getDraftValuesForBeneficialOwners from '@pages/ReimbursementAccount/NonUSD/utils/getDraftValuesForBeneficialOwners';
import getOwnerDetailsAndOwnerFilesForBeneficialOwners from '@pages/ReimbursementAccount/NonUSD/utils/getOwnerDetailsAndOwnerFilesForBeneficialOwners';
import isCompanyDirectorComplete from '@pages/ReimbursementAccount/NonUSD/utils/isCompanyDirectorComplete';

import {clearReimbursementAccountSaveCorpayOnboardingBeneficialOwners, saveCorpayOnboardingBeneficialOwners} from '@userActions/BankAccounts';
import {clearErrors, setDraftValues} from '@userActions/FormActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {ReimbursementAccountForm} from '@src/types/form/ReimbursementAccountForm';
import type {CorpayCompanyDirector, CorpayCompanySecretary} from '@src/types/onyx/ReimbursementAccount';

import {SafeString, Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';

import BeneficialOwnerDetailsFormPages from './BeneficialOwnerDetailsFormPages';
import BeneficialOwnersList from './BeneficialOwnersList';
import CompanyDirectorDetails from './CompanyDirectorDetails';
import CompanyDirectorsList from './CompanyDirectorsList';
import CompanySecretary from './CompanySecretary';
import OwnerDeclarations from './OwnerDeclarations';

const {PAGE_NAME, BENEFICIAL_OWNER_INFO_STEP} = CONST.NON_USD_BANK_ACCOUNT;
const SUB_PAGE_NAMES = BENEFICIAL_OWNER_INFO_STEP.SUB_PAGE_NAMES;
const {OWNERSHIP_PERCENTAGE, PREFIX} = BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
const {
    OWNS_MORE_THAN_25_PERCENT,
    ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE,
    BENEFICIAL_OWNERS,
    COMPANY_NAME,
    ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP,
    POLITICALLY_EXPOSED_PERSON,
    NAME_TITLE_POSITION_HELD,
} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

const OUTER_SUB_PAGES = new Set<string>([
    SUB_PAGE_NAMES.IS_USER_BENEFICIAL_OWNER,
    SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER,
    SUB_PAGE_NAMES.ARE_THERE_MORE_BENEFICIAL_OWNERS,
    SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST,
    SUB_PAGE_NAMES.OWNER_DECLARATIONS,
    SUB_PAGE_NAMES.COMPANY_DIRECTORS,
    SUB_PAGE_NAMES.COMPANY_DIRECTOR_DETAILS,
    SUB_PAGE_NAMES.COMPANY_SECRETARY,
    SUB_PAGE_NAMES.OWNER_DECLARATIONS_CONFIRMATION,
]);

function BeneficialOwnerInfo({onBackButtonPress, onSubmit, stepNames, currentSubPage, backTo}: NonUSDPageProps) {
    const {translate} = useLocalize();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);

    const companyName = reimbursementAccount?.achData?.corpay?.[COMPANY_NAME] ?? reimbursementAccountDraft?.[COMPANY_NAME] ?? '';
    const bankAccountID = reimbursementAccount?.achData?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const policyID = reimbursementAccount?.achData?.policyID;

    const isUserOwner = reimbursementAccountDraft?.[OWNS_MORE_THAN_25_PERCENT] ?? reimbursementAccount?.achData?.corpay?.[OWNS_MORE_THAN_25_PERCENT] ?? false;
    const isAnyoneElseOwner = reimbursementAccountDraft?.[ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE] ?? reimbursementAccount?.achData?.corpay?.[ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE] ?? false;
    const country = reimbursementAccountDraft?.[INPUT_IDS.ADDITIONAL_DATA.COUNTRY] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.COUNTRY];
    const isAustralianBusiness = country === CONST.COUNTRY.AU;
    const hasUSCitizenOwners = reimbursementAccountDraft?.[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP] ?? reimbursementAccount?.achData?.corpay?.[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP];
    const hasPoliticallyExposedPeople = reimbursementAccountDraft?.[POLITICALLY_EXPOSED_PERSON] ?? reimbursementAccount?.achData?.corpay?.[POLITICALLY_EXPOSED_PERSON];
    const ownerPEPDetails = reimbursementAccountDraft?.[NAME_TITLE_POSITION_HELD] ?? reimbursementAccount?.achData?.corpay?.[NAME_TITLE_POSITION_HELD] ?? '';
    const companyDirectors = reimbursementAccountDraft?.companyDirectors ?? reimbursementAccount?.achData?.corpay?.companyDirectors ?? [];
    const companySecretaries = reimbursementAccountDraft?.companySecretary ?? reimbursementAccount?.achData?.corpay?.companySecretary;
    const companyDirectorBeingModifiedIndex = reimbursementAccountDraft?.companyDirectorBeingModifiedIndex ?? companyDirectors.length;
    const savedBeneficialOwnerValues = getDraftValuesForBeneficialOwners(reimbursementAccount);
    const ownerKeys = reimbursementAccountDraft?.beneficialOwnerKeys ?? savedBeneficialOwnerValues.beneficialOwnerKeys;

    // Populate the form draft with beneficial owner data from the server.
    // Skip if draft values already exist (beneficialOwnerKeys is set) or if there are no saved owners to populate.
    useEffect(() => {
        if (reimbursementAccountDraft?.beneficialOwnerKeys || savedBeneficialOwnerValues.beneficialOwnerKeys.length === 0) {
            return;
        }
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, savedBeneficialOwnerValues);
    }, [reimbursementAccountDraft?.beneficialOwnerKeys, savedBeneficialOwnerValues]);

    const totalOwnedPercentageSum = ownerKeys.reduce((acc, key) => {
        const percentageKey = `${PREFIX}_${key}_${OWNERSHIP_PERCENTAGE}` as const;
        return acc + (Number(SafeString(reimbursementAccountDraft?.[percentageKey])) || 0);
    }, 0);

    const canAddMoreOwners = totalOwnedPercentageSum <= 75;

    const isSubmittingRef = useRef(false);

    const submit = ({
        anyIndividualOwn25PercentOrMore,
        declarations,
    }: {
        anyIndividualOwn25PercentOrMore?: boolean;
        declarations?: Pick<ReimbursementAccountForm, typeof ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP | typeof POLITICALLY_EXPOSED_PERSON | typeof NAME_TITLE_POSITION_HELD>;
    } = {}) => {
        const currentOwnerKeys = reimbursementAccountDraft?.beneficialOwnerKeys ?? [];
        const {ownerDetails, ownerFiles} = getOwnerDetailsAndOwnerFilesForBeneficialOwners(currentOwnerKeys, reimbursementAccountDraft);

        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {
            [OWNS_MORE_THAN_25_PERCENT]: isUserOwner,
            [ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE]: isAnyoneElseOwner,
            [BENEFICIAL_OWNERS]: JSON.stringify(ownerDetails),
        });

        isSubmittingRef.current = true;
        const hasUSCitizenship =
            declarations?.[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP] ??
            reimbursementAccountDraft?.[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP] ??
            reimbursementAccount?.achData?.corpay?.[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP];
        const isPoliticallyExposed =
            declarations?.[POLITICALLY_EXPOSED_PERSON] ?? reimbursementAccountDraft?.[POLITICALLY_EXPOSED_PERSON] ?? reimbursementAccount?.achData?.corpay?.[POLITICALLY_EXPOSED_PERSON];
        const pepDetails =
            declarations?.[NAME_TITLE_POSITION_HELD] ?? reimbursementAccountDraft?.[NAME_TITLE_POSITION_HELD] ?? reimbursementAccount?.achData?.corpay?.[NAME_TITLE_POSITION_HELD];
        saveCorpayOnboardingBeneficialOwners({
            inputs: JSON.stringify({
                ...ownerDetails,
                anyIndividualOwn25PercentOrMore,
                ...(isAustralianBusiness && getCorpayOwnerDeclarationPayload(hasUSCitizenship, isPoliticallyExposed, pepDetails)),

                // The directors are saved with the owner step, so they're on the bank account before the signers are asked for their details
                ...(isAustralianBusiness && {companyDirectors, companySecretary: companySecretaries ?? []}),
            }),
            ...ownerFiles,
            beneficialOwnerIDs: currentOwnerKeys.length > 0 ? currentOwnerKeys.join(',') : undefined,
            bankAccountID,
        });
    };

    useEffect(() => {
        if (reimbursementAccount?.errors || reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields || !reimbursementAccount?.isSuccess) {
            return;
        }

        // We need to check value of local isSubmittingRef because on initial render reimbursementAccount?.isSuccess is still true after submitting the previous step
        if (reimbursementAccount?.isSuccess && isSubmittingRef.current) {
            isSubmittingRef.current = false;
            onSubmit();
            clearReimbursementAccountSaveCorpayOnboardingBeneficialOwners();
        }

        return () => {
            clearReimbursementAccountSaveCorpayOnboardingBeneficialOwners();
        };
    }, [reimbursementAccount?.errors, reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields, reimbursementAccount?.isSuccess, onSubmit]);

    const prepareOwnerDetailsForm = (ownerID: string) => {
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {ownerBeingModifiedID: ownerID});
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.NAME, backTo}));
    };

    const handleOwnerDetailsFormFinished = () => {
        const ownerBeingModifiedID = reimbursementAccountDraft?.ownerBeingModifiedID ?? CONST.NON_USD_BANK_ACCOUNT.CURRENT_USER_KEY;
        const currentOwnerKeys = reimbursementAccountDraft?.beneficialOwnerKeys ?? [];
        const isFreshOwner = !currentOwnerKeys.includes(ownerBeingModifiedID);
        const isEditingCreatedOwner = reimbursementAccountDraft?.isEditingCreatedOwner ?? false;
        const isUserEnteringHisOwnData = ownerBeingModifiedID === CONST.NON_USD_BANK_ACCOUNT.CURRENT_USER_KEY;

        let updatedOwnerKeys = currentOwnerKeys;
        if (isFreshOwner) {
            updatedOwnerKeys = [...currentOwnerKeys, ownerBeingModifiedID];
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {beneficialOwnerKeys: updatedOwnerKeys});
        }

        const updatedTotalSum = updatedOwnerKeys.reduce((acc, key) => {
            const percentageKey = `${PREFIX}_${key}_${OWNERSHIP_PERCENTAGE}` as const;
            return acc + (Number(SafeString(reimbursementAccountDraft?.[percentageKey])) || 0);
        }, 0);
        const canAddMore = updatedTotalSum <= 75;

        if (isEditingCreatedOwner || !canAddMore) {
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {isEditingCreatedOwner: false});
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST, backTo}));
        } else if (isUserEnteringHisOwnData) {
            Navigation.navigate(
                ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER, backTo}),
            );
        } else {
            Navigation.navigate(
                ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.ARE_THERE_MORE_BENEFICIAL_OWNERS, backTo}),
            );
        }
    };

    const handleOwnerEdit = (ownerID: string) => {
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {ownerBeingModifiedID: ownerID, isEditingCreatedOwner: true});
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.NAME, backTo}));
    };

    const editOwnerDeclarations = () => {
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.OWNER_DECLARATIONS, backTo}));
    };

    const goToCompanyDirectors = () => {
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_DIRECTORS, backTo}));
    };

    const goToCompanySecretary = () => {
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_SECRETARY, backTo}));
    };

    const editCompanyDirector = (index: number) => {
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {companyDirectorBeingModifiedIndex: index});
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_DIRECTOR_DETAILS, backTo}));
    };

    const updateCompanyDirectors = (directors: CorpayCompanyDirector[]) => {
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {companyDirectors: directors});
        Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_DIRECTORS, backTo}));
    };

    const saveCompanyDirector = (director: CorpayCompanyDirector) => {
        const updatedDirectors = [...companyDirectors];
        updatedDirectors[companyDirectorBeingModifiedIndex] = director;
        updateCompanyDirectors(updatedDirectors);
    };

    const removeCompanyDirector = () => {
        updateCompanyDirectors(companyDirectors.filter((_, index) => index !== companyDirectorBeingModifiedIndex));
    };

    const saveCompanySecretary = async (secretaries: CorpayCompanySecretary[]) => {
        // The confirmation page reads the secretary from the draft, so it has to be saved before we navigate there
        await setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {companySecretary: secretaries});
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.OWNER_DECLARATIONS_CONFIRMATION, backTo}));
    };

    const saveOwnerDeclarations = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => {
        await setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {
            [ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP]: values[ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP],
            [POLITICALLY_EXPOSED_PERSON]: values[POLITICALLY_EXPOSED_PERSON],
            [NAME_TITLE_POSITION_HELD]: values[NAME_TITLE_POSITION_HELD],
        });
        goToCompanyDirectors();
    };

    const getDeclarationTitle = (value: boolean | string | undefined) => {
        if (value === undefined || value === '') {
            return '';
        }
        return translate(value === true || value === 'true' ? 'common.yes' : 'common.no');
    };

    const confirmOwnerDeclarations = () => {
        const hasUSAnswer = hasUSCitizenOwners === true || hasUSCitizenOwners === false || hasUSCitizenOwners === 'true' || hasUSCitizenOwners === 'false';
        const hasPEPAnswer =
            hasPoliticallyExposedPeople === true || hasPoliticallyExposedPeople === false || hasPoliticallyExposedPeople === 'true' || hasPoliticallyExposedPeople === 'false';
        // A direct link to confirmation must not turn missing declarations into No answers.
        if (!hasUSAnswer || !hasPEPAnswer || ((hasPoliticallyExposedPeople === true || hasPoliticallyExposedPeople === 'true') && !ownerPEPDetails.trim())) {
            editOwnerDeclarations();
            return;
        }
        if (companyDirectors.length === 0 || !companyDirectors.every(isCompanyDirectorComplete)) {
            goToCompanyDirectors();
            return;
        }
        if (companySecretaries === undefined) {
            goToCompanySecretary();
            return;
        }
        submit({anyIndividualOwn25PercentOrMore: isUserOwner || isAnyoneElseOwner});
    };

    const ownerDeclarationSummaryItems = [
        {
            id: ANY_BENEFICIAL_OWNERS_HOLD_US_CITIZENSHIP,
            title: getDeclarationTitle(hasUSCitizenOwners),
            description: translate('ownershipInfoStep.anyUSCitizenOwners'),
            shouldShowRightIcon: true,
            onPress: editOwnerDeclarations,
        },
        {
            id: POLITICALLY_EXPOSED_PERSON,
            title: getDeclarationTitle(hasPoliticallyExposedPeople),
            description: translate('ownershipInfoStep.isPoliticallyExposed'),
            shouldShowRightIcon: true,
            onPress: editOwnerDeclarations,
        },
        ...(hasPoliticallyExposedPeople === true || hasPoliticallyExposedPeople === 'true'
            ? [{id: NAME_TITLE_POSITION_HELD, title: ownerPEPDetails, description: translate('ownershipInfoStep.pepDetails'), shouldShowRightIcon: true, onPress: editOwnerDeclarations}]
            : []),
        {
            id: 'companyDirectors',
            title: companyDirectors.map((director) => director.FullName).join(', '),
            description: translate('ownershipInfoStep.companyDirectors'),
            shouldShowRightIcon: true,
            onPress: goToCompanyDirectors,
        },
        {
            id: 'companySecretary',
            title: companySecretaries === undefined ? '' : (companySecretaries.at(0)?.FullLegalName ?? translate('common.no')),
            description: translate('ownershipInfoStep.companySecretary'),
            shouldShowRightIcon: true,
            onPress: goToCompanySecretary,
        },
    ];

    const handleIsUserOwnerSelected = (value: boolean) => {
        const currentOwnerKeys = reimbursementAccountDraft?.beneficialOwnerKeys ?? [];
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {[OWNS_MORE_THAN_25_PERCENT]: value});

        if (value) {
            if (currentOwnerKeys.length >= 4) {
                setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {beneficialOwnerKeys: currentOwnerKeys.slice(0, 3)});
            }
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {ownerBeingModifiedID: CONST.NON_USD_BANK_ACCOUNT.CURRENT_USER_KEY});
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.NAME, backTo}));
        } else {
            const filteredKeys = currentOwnerKeys.filter((key) => key !== CONST.NON_USD_BANK_ACCOUNT.CURRENT_USER_KEY);
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {beneficialOwnerKeys: filteredKeys});
            Navigation.navigate(
                ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER, backTo}),
            );
        }
    };

    const handleIsAnyoneElseOwnerSelected = (value: boolean) => {
        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {[ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE]: value});

        if (!value && !isUserOwner) {
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {beneficialOwnerKeys: []});
            if (isAustralianBusiness) {
                Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.OWNER_DECLARATIONS, backTo}));
            } else {
                submit({anyIndividualOwn25PercentOrMore: false});
            }
            return;
        }

        if (!value && isUserOwner) {
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {beneficialOwnerKeys: [CONST.NON_USD_BANK_ACCOUNT.CURRENT_USER_KEY]});
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST, backTo}));
            return;
        }

        if (!canAddMoreOwners) {
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST, backTo}));
            return;
        }

        prepareOwnerDetailsForm(Str.guid());
    };

    const handleAreThereMoreSelected = (value: boolean) => {
        if (!value || !canAddMoreOwners) {
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST, backTo}));
            return;
        }

        setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {[ANY_INDIVIDUAL_OWN_25_PERCENT_OR_MORE]: true});
        prepareOwnerDetailsForm(Str.guid());
    };

    const handleBackButtonPress = () => {
        clearErrors(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM);
        if (currentSubPage === SUB_PAGE_NAMES.IS_USER_BENEFICIAL_OWNER) {
            onBackButtonPress();
        } else if (currentSubPage === SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.IS_USER_BENEFICIAL_OWNER, backTo}));
        } else if (currentSubPage === SUB_PAGE_NAMES.ARE_THERE_MORE_BENEFICIAL_OWNERS) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER, backTo}));
        } else if (currentSubPage === SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.CONFIRMATION, backTo}));
        } else if (currentSubPage === SUB_PAGE_NAMES.OWNER_DECLARATIONS) {
            Navigation.goBack(
                ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({
                    policyID,
                    page: PAGE_NAME.BENEFICIAL_OWNER_INFO,
                    subPage: ownerKeys.length ? SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST : SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER,
                    backTo,
                }),
            );
        } else if (currentSubPage === SUB_PAGE_NAMES.COMPANY_DIRECTORS) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.OWNER_DECLARATIONS, backTo}));
        } else if (currentSubPage === SUB_PAGE_NAMES.COMPANY_DIRECTOR_DETAILS || currentSubPage === SUB_PAGE_NAMES.COMPANY_SECRETARY) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_DIRECTORS, backTo}));
        } else if (currentSubPage === SUB_PAGE_NAMES.OWNER_DECLARATIONS_CONFIRMATION) {
            Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.COMPANY_SECRETARY, backTo}));
        } else {
            Navigation.goBack();
        }
    };

    if (currentSubPage && !OUTER_SUB_PAGES.has(currentSubPage)) {
        return (
            <BeneficialOwnerDetailsFormPages
                stepNames={stepNames}
                policyID={policyID}
                onFinished={handleOwnerDetailsFormFinished}
                backTo={backTo}
            />
        );
    }

    return (
        <InteractiveStepWrapper
            wrapperID="BeneficialOwnerInfo"
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('ownershipInfoStep.ownerInfo')}
            stepNames={stepNames}
            shouldShowOfflineIndicatorInWideScreen={currentSubPage === SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST}
            startStepIndex={3}
        >
            {currentSubPage === SUB_PAGE_NAMES.IS_USER_BENEFICIAL_OWNER && (
                <YesNoStep
                    title={translate('ownershipInfoStep.doYouOwn', companyName)}
                    description={translate('ownershipInfoStep.regulationsRequire')}
                    defaultValue={isUserOwner}
                    onSelectedValue={handleIsUserOwnerSelected}
                    isLoading={reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.IS_ANYONE_ELSE_BENEFICIAL_OWNER && (
                <YesNoStep
                    title={translate('ownershipInfoStep.doesAnyoneOwn', companyName)}
                    description={translate('ownershipInfoStep.regulationsRequire')}
                    defaultValue={isAnyoneElseOwner}
                    onSelectedValue={handleIsAnyoneElseOwnerSelected}
                    isLoading={reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.ARE_THERE_MORE_BENEFICIAL_OWNERS && (
                <YesNoStep
                    title={translate('ownershipInfoStep.areThereOther', companyName)}
                    description={translate('ownershipInfoStep.regulationsRequire')}
                    defaultValue={false}
                    onSelectedValue={handleAreThereMoreSelected}
                    isLoading={reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.BENEFICIAL_OWNERS_LIST && (
                <BeneficialOwnersList
                    handleConfirmation={(value) => {
                        if (!isAustralianBusiness) {
                            submit(value);
                            return;
                        }
                        Navigation.navigate(
                            ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BENEFICIAL_OWNER_INFO, subPage: SUB_PAGE_NAMES.OWNER_DECLARATIONS, backTo}),
                        );
                    }}
                    handleOwnerEdit={handleOwnerEdit}
                    ownerKeys={ownerKeys}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.OWNER_DECLARATIONS && (
                <OwnerDeclarations
                    onSubmit={(values) => {
                        saveOwnerDeclarations(values);
                    }}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.COMPANY_DIRECTORS && (
                <CompanyDirectorsList
                    directors={companyDirectors}
                    onSelectDirector={editCompanyDirector}
                    onAddDirector={() => editCompanyDirector(companyDirectors.length)}
                    onConfirm={goToCompanySecretary}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.COMPANY_DIRECTOR_DETAILS && (
                <CompanyDirectorDetails
                    key={companyDirectorBeingModifiedIndex}
                    director={companyDirectors.at(companyDirectorBeingModifiedIndex)}
                    onSubmit={saveCompanyDirector}
                    onRemove={companyDirectorBeingModifiedIndex < companyDirectors.length ? removeCompanyDirector : undefined}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.COMPANY_SECRETARY && (
                <CompanySecretary
                    secretaries={companySecretaries}
                    onSubmit={(secretaries) => {
                        saveCompanySecretary(secretaries);
                    }}
                />
            )}
            {currentSubPage === SUB_PAGE_NAMES.OWNER_DECLARATIONS_CONFIRMATION && (
                <ConfirmationStep
                    isEditing={false}
                    onNext={confirmOwnerDeclarations}
                    onMove={editOwnerDeclarations}
                    pageTitle={translate('ownershipInfoStep.letsDoubleCheck')}
                    summaryItems={ownerDeclarationSummaryItems}
                    isLoading={reimbursementAccount?.isSavingCorpayOnboardingBeneficialOwnersFields}
                    error={getLatestErrorMessage(reimbursementAccount)}
                    showOnfidoLinks={false}
                />
            )}
        </InteractiveStepWrapper>
    );
}

export default BeneficialOwnerInfo;
