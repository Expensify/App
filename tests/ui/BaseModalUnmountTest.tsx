/** Verifies the steps BaseModal runs when it is removed from the page while it is still open. */
import {render} from '@testing-library/react-native';

import BaseModal from '@components/Modal/BaseModal';
import * as ReanimatedModalModule from '@components/Modal/ReanimatedModal';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

describe('BaseModal unmount', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('runs the will-hide step before the hide when it is unmounted while still visible', () => {
        // Given a visible modal. On web the will-hide step gives the browser its theme color back
        jest.spyOn(ReanimatedModalModule, 'default').mockImplementation(() => <View />);
        const calls: string[] = [];
        const {unmount} = render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.POPOVER}
                onModalWillHide={() => calls.push('willHide')}
                onModalHide={() => calls.push('hide')}
            >
                {null}
            </BaseModal>,
        );
        expect(calls).toEqual([]);

        // When it is unmounted without its isVisible prop turning false, which is how the search popover closes
        unmount();

        // Then both steps ran once and in the same order as in a normal close
        expect(calls).toEqual(['willHide', 'hide']);
    });
});
