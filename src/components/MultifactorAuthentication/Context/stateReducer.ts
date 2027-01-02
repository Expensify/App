import {MULTIFACTOR_AUTHENTICATION_SCENARIO_CONFIG} from '@components/MultifactorAuthentication/config';
import type {MultifactorAuthenticationScenarioConfig} from '@components/MultifactorAuthentication/config/types';

import CONST from '@src/CONST';

import type {Action, MultifactorAuthenticationState} from './types';

const DEFAULT_STATE: MultifactorAuthenticationState = {
    isModalOpen: false,
    error: undefined,
    continuableError: undefined,
    validateCode: undefined,
    registrationChallenge: undefined,
    authorizationChallenge: undefined,
    softPromptApproved: false,
    scenarioName: undefined,
    scenario: undefined,
    payload: undefined,
    isRegistrationComplete: false,
    isAuthorizationComplete: false,
    isFlowComplete: false,
    authenticationMethod: undefined,
    scenarioResponse: undefined,
    isCancelConfirmVisible: false,
};

/**
 * Reducer function that manages the multifactor authentication state machine.
 * Handles all state transitions based on dispatched actions, including:
 * - Error handling (fatal errors and continuable errors like invalid codes)
 * - Challenge management (registration and authorization)
 * - Flow progression tracking
 * - Scenario and payload management
 *
 * @param state - The current state
 * @param action - The action to process with type-specific payload
 * @returns The new state after applying the action
 */
function stateReducer(state: MultifactorAuthenticationState, action: Action): MultifactorAuthenticationState {
    switch (action.type) {
        case 'SET_ERROR': {
            if (action.payload === undefined) {
                return {...state, error: undefined, continuableError: undefined};
            }
            // Invalid validate code is a continuable error - it doesn't fail the entire MFA flow,
            // instead it's displayed on the current screen and the user can retry
            if (action.payload.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE) {
                return {...state, continuableError: action.payload, error: undefined};
            }
            return {...state, error: action.payload, continuableError: undefined};
        }
        case 'CLEAR_CONTINUABLE_ERROR':
            return {...state, continuableError: undefined};
        case 'SET_VALIDATE_CODE':
            return {...state, validateCode: action.payload};
        case 'SET_REGISTRATION_CHALLENGE':
            return {...state, registrationChallenge: action.payload};
        case 'SET_AUTHORIZATION_CHALLENGE':
            return {...state, authorizationChallenge: action.payload};
        case 'SET_SOFT_PROMPT_APPROVED':
            return {...state, softPromptApproved: action.payload};
        case 'SET_SCENARIO':
            return {...state, scenario: action.payload};
        case 'SET_PAYLOAD':
            return {...state, payload: action.payload};
        case 'SET_REGISTRATION_COMPLETE':
            return {...state, isRegistrationComplete: action.payload};
        case 'SET_AUTHORIZATION_COMPLETE':
            return {...state, isAuthorizationComplete: action.payload};
        case 'SET_FLOW_COMPLETE':
            // Clear cancel-confirm so it doesn't linger over the outcome screen.
            return {...state, isFlowComplete: action.payload, isCancelConfirmVisible: action.payload ? false : state.isCancelConfirmVisible};
        case 'SET_AUTHENTICATION_METHOD':
            return {...state, authenticationMethod: action.payload};
        case 'SET_SCENARIO_RESPONSE':
            return {...state, scenarioResponse: action.payload};
        case 'SET_CANCEL_CONFIRM_VISIBLE':
            return {...state, isCancelConfirmVisible: action.payload};
        case 'INIT': {
            // Race guard: drop duplicate INIT — reducer sees latest state, catches stale-closure dispatches.
            if (state.scenario) {
                return state;
            }
            // We can safely make this assertion because the params type is already type-guarded in both the executeScenario and the actions themselves.
            // Each scenario config satisfies MultifactorAuthenticationScenarioConfig at definition; the union prevents direct assertion.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Indexing MULTIFACTOR_AUTHENTICATION_SCENARIO_CONFIG by a scenario union yields configs with contravariant payload-specific action handlers that cannot assign to the erased MultifactorAuthenticationScenarioConfig in state
            const scenario = MULTIFACTOR_AUTHENTICATION_SCENARIO_CONFIG[action.payload.scenario] as MultifactorAuthenticationScenarioConfig;
            return {
                ...DEFAULT_STATE,
                isModalOpen: true,
                scenarioName: action.payload.scenario,
                scenario,
                payload: action.payload.payload,
            };
        }
        case 'CLOSE_MODAL':
            // Also clear isCancelConfirmVisible. CLOSE_MODAL can close the navigator without the
            // flow ever completing (e.g. cancel() short-circuits to CLOSE_MODAL when offline), so
            // SET_FLOW_COMPLETE's clear path doesn't run and the cancel-confirm dialog would
            // otherwise linger over the closing navigator.
            return {...state, isModalOpen: false, isCancelConfirmVisible: false};
        case 'RESET':
            return DEFAULT_STATE;
        case 'REREGISTER':
            // Re-registration restarts the flow in-place: keep the modal mounted so the navigator does not
            // play the close animation (which would unmount mid-flow and strand the user via RESET).
            return {
                ...DEFAULT_STATE,
                isModalOpen: true,
                scenarioName: state.scenarioName,
                scenario: state.scenario,
                payload: state.payload,
            };
        default:
            return state;
    }
}

export {DEFAULT_STATE, stateReducer};
