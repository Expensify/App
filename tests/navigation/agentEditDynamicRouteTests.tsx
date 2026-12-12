import {act, render} from '@testing-library/react-native';

import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getStateForDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/getStateForDynamicRoute';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import Navigation from '@libs/Navigation/Navigation';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import {findFocusedRoute} from '@react-navigation/native';
import React from 'react';

import createMock from '../utils/createMock';
import requireNavigationContainer from '../utils/requireNavigationContainer';
import TestNavigationContainer from '../utils/TestNavigationContainer';

jest.mock('@libs/getIsNarrowLayout', () => jest.fn());
jest.mock('@pages/inbox/sidebar/NavigationTabBarAvatar');

const ACCOUNT_ID = 88442211;
const EDIT_PATH = createDynamicRoute(DYNAMIC_ROUTES.AGENT_EDIT.getRoute(ACCOUNT_ID), ROUTES.SETTINGS_AGENTS);

afterEach(() => {
    jest.restoreAllMocks();
});

describe('agent edit dynamic route params', () => {
    it.each([
        {path: EDIT_PATH, screen: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT},
        {path: `${EDIT_PATH}/prompt` as const, screen: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT},
        {path: `${EDIT_PATH}/name` as const, screen: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_NAME},
        {path: `${EDIT_PATH}/avatar` as const, screen: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_AVATAR},
    ])('preserves a string accountID for $screen', ({path, screen}) => {
        // Given an agent editor URL whose ID must match the string written by reconciliation
        // When the URL passes through the dynamic route parser
        const focusedRoute = findFocusedRoute(getStateFromPath(path));

        // Then route identity matches the reconciled editor
        expect(focusedRoute).toMatchObject({name: screen, params: {accountID: String(ACCOUNT_ID)}});
    });

    it('preserves a string accountID inherited from the parent route', () => {
        // Given string params inherited from the reconciled agent editor
        const parentParams = {accountID: String(ACCOUNT_ID)};

        // When the instructions route inherits those params
        const focusedRoute = findFocusedRoute(getStateForDynamicRoute(`${EDIT_PATH}/prompt`, 'AGENT_EDIT_PROMPT', parentParams));

        // Then route identity is preserved without mutating the parent params
        expect(focusedRoute).toMatchObject({name: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT, params: {accountID: String(ACCOUNT_ID)}});
        expect(parentParams).toEqual({accountID: String(ACCOUNT_ID)});
    });

    it('keeps profile accountIDs as strings when there is no configured parser', () => {
        // Given a profile URL, which intentionally has no accountID parser
        // When the URL is parsed
        const focusedRoute = findFocusedRoute(getStateFromPath(`/a/${ACCOUNT_ID}`));

        // Then profile route identity continues to use a string ID
        expect(focusedRoute).toMatchObject({name: SCREENS.DYNAMIC_PROFILE, params: {accountID: String(ACCOUNT_ID)}});
    });
});

describe('going back to a reconciled agent editor', () => {
    it.each([SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT, SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_NAME])('pops instead of replacing from %s', (screen) => {
        // Given a mounted editor whose ID was updated to a string when CreateAgent completed
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);
        render(<TestNavigationContainer initialState={{index: 0, routes: [{name: NAVIGATORS.TAB_NAVIGATOR}]}} />);
        const navigationContainer = requireNavigationContainer();
        const state = createMock<NavigationState>({
            key: 'root',
            index: 1,
            routes: [
                {key: 'tabs', name: NAVIGATORS.TAB_NAVIGATOR},
                {
                    key: 'modal',
                    name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                    state: {
                        key: 'modal-stack',
                        index: 0,
                        routes: [
                            {
                                key: 'settings',
                                name: SCREENS.RIGHT_MODAL.SETTINGS,
                                state: {
                                    key: 'agent-edit-stack',
                                    index: 1,
                                    routes: [
                                        {key: 'edit', name: SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT, params: {accountID: String(ACCOUNT_ID)}},
                                        {key: 'field', name: screen, params: {accountID: String(ACCOUNT_ID)}},
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        });
        jest.spyOn(navigationContainer, 'getRootState').mockReturnValue(state);
        const dispatch = jest.spyOn(navigationContainer, 'dispatch').mockImplementation(() => {});

        // When saving the field returns to the editor by its URL
        act(() => Navigation.goBack(EDIT_PATH));

        // Then navigation pops the field rather than stacking a second editor with REPLACE
        expect(dispatch).toHaveBeenCalledWith({type: 'POP', payload: {count: 1}, target: 'agent-edit-stack'});
        expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: 'REPLACE'}));
    });
});
