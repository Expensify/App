import {render, screen} from '@testing-library/react-native';

import BaseHTMLEngineProvider from '@components/HTMLEngineProvider/BaseHTMLEngineProvider';
import RenderHTML from '@components/RenderHTML';

import React from 'react';

const INLINE_FONT_SIZE = 99;

// Keep the HTML library real so these tests catch incompatible parser and provider changes.
describe('RenderHTML integration', () => {
    it('renders custom tags and decodes entities', () => {
        // Given HTML with app-specific models whose parsing must survive a library upgrade
        const html = '<success>Approved &amp; paid</success>';

        // When the app provider and renderer use the real HTML engine
        render(
            <BaseHTMLEngineProvider>
                <RenderHTML html={html} />
            </BaseHTMLEngineProvider>,
        );

        // Then content inside a nonstandard tag remains visible and entities remain readable
        expect(screen.getByText(/Approved & paid/)).toBeOnTheScreen();
    });

    it.each([true, false])('preserves inherited text defaults when selection is %s', (isSelectable) => {
        // Given HTML whose inline CSS must not override the app's text configuration
        const html = `<success style="font-size: ${INLINE_FONT_SIZE}px">Configured text</success>`;

        // When a nested selection provider renders a custom tag using the real provider contexts
        render(
            <BaseHTMLEngineProvider textSelectable={!isSelectable}>
                <RenderHTML
                    html={html}
                    isSelectable={isSelectable}
                />
            </BaseHTMLEngineProvider>,
        );

        // Then selection changes without losing inherited defaults or enabling inline CSS
        const text = screen.getByText(/Configured text/);
        expect(text).toHaveProp('selectable', isSelectable);
        expect(text).toHaveProp('allowFontScaling', false);
        expect(text).toHaveProp('textBreakStrategy', 'simple');
        expect(text).not.toHaveStyle({fontSize: INLINE_FONT_SIZE});
    });
});
