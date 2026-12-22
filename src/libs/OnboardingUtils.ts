import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import type {OnboardingInvite} from '@src/CONST';
import type {IntroSelected, OnboardingPurpose, Policy} from '@src/types/onyx';
import type {JoinablePolicy} from '@src/types/onyx/JoinablePolicies';

import type {OnyxEntry} from 'react-native-onyx';

import {PUBLIC_DOMAINS_SET} from 'expensify-common';

import type {getOnboardingMessages, OnboardingMessage} from './actions/Welcome/OnboardingFlow';

import {getEmailDomain} from './LoginUtils';

type GetJoinWorkspaceMessageParams = {
    joinWorkspaceMessages: ReturnType<typeof getOnboardingMessages>['joinWorkspaceMessages'];
    onboardingPolicyID: OnyxEntry<string>;
    onboardingPolicy: OnyxEntry<Policy>;
    workEmail: string;
    isValidated: boolean;
};

type JoinWorkspaceCompletion = {
    engagementChoice: typeof CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE | typeof CONST.ONBOARDING_CHOICES.SUBMIT;
    onboardingMessage: OnboardingMessage;
};

type OnboardingSessionState = {
    isSupportalSession: boolean;
    isActingAsDelegate: boolean;
    isSingleNewDotEntry: boolean;
    isHybridAppOnboardingCompleted: boolean | undefined;
};

type SupportedInviteOnboardingChoice = typeof CONST.ONBOARDING_CHOICES.ADMIN | typeof CONST.ONBOARDING_CHOICES.SUBMIT | typeof CONST.ONBOARDING_CHOICES.CHAT_SPLIT;
type SupportedPendingInviteIntroSelected = IntroSelected & {
    choice: SupportedInviteOnboardingChoice;
    inviteType: Exclude<OnboardingInvite, typeof CONST.ONBOARDING_INVITE_TYPES.IOU | typeof CONST.ONBOARDING_INVITE_TYPES.INVOICE>;
};

/**
 * Returns true when the onboarding choice is one of the "track" variants
 * (TRACK_BUSINESS/TRACK_WORKSPACE, TRACK_PERSONAL, or the legacy PERSONAL_SPEND).
 * Note: TRACK_BUSINESS and TRACK_WORKSPACE share the same value ('newDotTrackWorkspace'),
 * so checking TRACK_BUSINESS covers both.
 * Extracted here so that adding a new track-type choice only requires one edit.
 */
function isTrackOnboardingChoice(choice: OnyxEntry<OnboardingPurpose>): choice is OnboardingPurpose {
    return choice === CONST.ONBOARDING_CHOICES.TRACK_BUSINESS || choice === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL || choice === CONST.ONBOARDING_CHOICES.PERSONAL_SPEND;
}

function isSupportedInviteOnboardingChoice(choice: OnyxEntry<OnboardingPurpose>): choice is SupportedInviteOnboardingChoice {
    return choice === CONST.ONBOARDING_CHOICES.ADMIN || choice === CONST.ONBOARDING_CHOICES.SUBMIT || choice === CONST.ONBOARDING_CHOICES.CHAT_SPLIT;
}

function isSupportedPendingInviteOnboarding(introSelected: OnyxEntry<IntroSelected>): introSelected is SupportedPendingInviteIntroSelected {
    if (!introSelected) {
        return false;
    }

    if (!introSelected.inviteType || introSelected.isInviteOnboardingComplete) {
        return false;
    }

    const isInviteIOUorInvoice = introSelected.inviteType === CONST.ONBOARDING_INVITE_TYPES.IOU || introSelected.inviteType === CONST.ONBOARDING_INVITE_TYPES.INVOICE;

    return isSupportedInviteOnboardingChoice(introSelected.choice) && !isInviteIOUorInvoice;
}

/**
 * Returns true when the user joined the workspace they picked during onboarding.
 * Asking to join also adds the workspace to Onyx, but that record only marks the request as pending.
 */
function hasJoinedOnboardingPolicy(onboardingPolicy: OnyxEntry<Policy>): boolean {
    return !!onboardingPolicy && !onboardingPolicy.isJoinRequestPending;
}

function getJoinWorkspaceMessage({joinWorkspaceMessages, onboardingPolicyID, onboardingPolicy, workEmail, isValidated}: GetJoinWorkspaceMessageParams): OnboardingMessage {
    if (onboardingPolicyID) {
        // The join task is already done for a workspace the user joined, so the message drops it.
        return hasJoinedOnboardingPolicy(onboardingPolicy) ? {...joinWorkspaceMessages.joinWorkspace, tasks: []} : joinWorkspaceMessages.joinWorkspace;
    }
    if (PUBLIC_DOMAINS_SET.has(getEmailDomain(workEmail))) {
        return joinWorkspaceMessages.addWorkEmail;
    }
    if (!isValidated) {
        return joinWorkspaceMessages.validateEmail;
    }
    return joinWorkspaceMessages.empty;
}

/**
 * Selects the intent and message that complete Join Workspace onboarding, for both the saved-name and personal-details steps.
 * Users waiting for an admin to approve their request will submit expenses to that workspace, so they complete with the Submit intent.
 */
function getJoinWorkspaceCompletion(messageParams: GetJoinWorkspaceMessageParams): JoinWorkspaceCompletion {
    if (messageParams.onboardingPolicy?.isJoinRequestPending) {
        return {engagementChoice: CONST.ONBOARDING_CHOICES.SUBMIT, onboardingMessage: messageParams.joinWorkspaceMessages.requested};
    }
    return {engagementChoice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE, onboardingMessage: getJoinWorkspaceMessage(messageParams)};
}

/** Onboarding posts no Concierge message of its own when the server sends the Submit welcome instead. */
const EMPTY_ONBOARDING_MESSAGE: OnboardingMessage = {message: '', tasks: []};

/**
 * Returns true when joining this workspace from onboarding adds the user to a Submit workspace right away.
 * The server posts the Submit welcome in the member's Concierge DM, so onboarding sends no message of its own and lands on Concierge.
 * Asking to join adds nobody until an admin approves, so onboarding sends its own message for those users.
 */
function isAutoJoinSubmitPolicy(policy: OnyxEntry<JoinablePolicy>): boolean {
    return !!policy?.automaticJoiningEnabled && policy.policyType === CONST.POLICY.TYPE.SUBMIT;
}

/**
 * Sessions that never open onboarding, whatever the account: test builds, supportal and copilot sessions, a single NewDot entry from OldDot,
 * and the first HybridApp transition. The onboarding guard and AuthScreens share it, so AuthScreens never sends OpenApp to decide
 * onboarding for a session the guard would keep out of it.
 */
function isOnboardingSkippedForSession({isSupportalSession, isActingAsDelegate, isSingleNewDotEntry, isHybridAppOnboardingCompleted}: OnboardingSessionState): boolean {
    const isFirstTimeHybridAppTransition = CONFIG.IS_HYBRID_APP && isHybridAppOnboardingCompleted !== true;
    return CONFIG.SKIP_ONBOARDING || isSupportalSession || isActingAsDelegate || isSingleNewDotEntry || isFirstTimeHybridAppTransition;
}

export {
    EMPTY_ONBOARDING_MESSAGE,
    getJoinWorkspaceCompletion,
    hasJoinedOnboardingPolicy,
    isAutoJoinSubmitPolicy,
    isOnboardingSkippedForSession,
    isSupportedInviteOnboardingChoice,
    isSupportedPendingInviteOnboarding,
    isTrackOnboardingChoice,
};
