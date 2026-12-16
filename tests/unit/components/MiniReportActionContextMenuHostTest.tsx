import {render} from '@testing-library/react-native';

import type * as MiniReportActionContextMenuWebModule from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx';
import MiniReportActionContextMenuHostContext from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import React from 'react';

const mockCreatePortal = jest.fn<React.ReactNode, [React.ReactNode, Element | DocumentFragment]>((children) => children);

jest.mock('react-dom', () => ({
    createPortal: (children: React.ReactNode, container: Element | DocumentFragment) => mockCreatePortal(children, container),
}));

jest.mock('@pages/inbox/report/ContextMenu/BaseReportActionContextMenu', () => () => null);

// The React Native Jest preset resolves index.native.tsx first, so the web variant is loaded explicitly by file name
const MiniReportActionContextMenu = jest.requireActual<typeof MiniReportActionContextMenuWebModule>('@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx').default;

const anchor = {current: document.createElement('div')};

describe('MiniReportActionContextMenu host', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('renders the menu inside the row when no host is mounted', () => {
        // Given a row outside the chat list, like a search result, where nothing provides a host
        // When the row shows its menu
        render(
            <MiniReportActionContextMenu
                reportID="1"
                originalReportID="1"
                reportActionID="1"
                anchor={anchor}
                isVisible
            />,
        );

        // Then the menu stays inline, as it was before the host existed
        expect(mockCreatePortal).not.toHaveBeenCalled();
    });

    it('portals the menu into the host while it shows and stops following the row once it hides', () => {
        // Given a chat list that provides a host element
        const hostElement = document.createElement('div');
        const cancelAnimationFrameSpy = jest.spyOn(window, 'cancelAnimationFrame');

        // When a hovered row shows its menu
        const {unmount} = render(
            <MiniReportActionContextMenuHostContext.Provider value={hostElement}>
                <MiniReportActionContextMenu
                    reportID="1"
                    originalReportID="1"
                    reportActionID="1"
                    anchor={anchor}
                    isVisible
                />
            </MiniReportActionContextMenuHostContext.Provider>,
        );

        // Then the menu is rendered into the host instead of the row, so the row never has to overflow its cell
        expect(mockCreatePortal).toHaveBeenCalledWith(expect.anything(), hostElement);

        // When the row stops showing the menu
        unmount();

        // Then the per-frame position update stops with it, so a hidden menu costs nothing
        expect(cancelAnimationFrameSpy).toHaveBeenCalled();
    });
});
