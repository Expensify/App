import {act, renderHook} from '@testing-library/react-native';

import useHtmlPaste from '@hooks/useHtmlPaste';

import type {ComponentRef, RefObject} from 'react';
import type {TextInput} from 'react-native';

import createMock from '../../utils/createMock';

jest.mock('@src/hooks/useHtmlPaste', (): typeof useHtmlPaste => {
    return jest.requireActual('@hooks/useHtmlPaste/index.web.ts');
});

const originalRangeGeometryDescriptor = Object.getOwnPropertyDescriptor(Range.prototype, 'getBoundingClientRect');
let didInstallRangeGeometry = false;

beforeAll(() => {
    if (typeof Range.prototype.getBoundingClientRect === 'function') {
        return;
    }

    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
        configurable: true,
        writable: true,
        value: (): DOMRect => ({
            top: 0,
            left: 0,
            width: 0,
            height: 0,
            right: 0,
            bottom: 0,
            x: 0,
            y: 0,
            toJSON: () => {},
        }),
    });
    didInstallRangeGeometry = true;
});

afterAll(() => {
    if (!didInstallRangeGeometry) {
        return;
    }

    if (originalRangeGeometryDescriptor) {
        Object.defineProperty(Range.prototype, 'getBoundingClientRect', originalRangeGeometryDescriptor);
    } else {
        Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    }
});

describe('useHtmlPaste composer paste', () => {
    let textInputRef: RefObject<(HTMLDivElement & Pick<ComponentRef<typeof TextInput>, 'isFocused'>) | null>;
    let textInputElement: HTMLDivElement;

    const createPasteEvent = (text: string, html = ''): ClipboardEvent => {
        const clipboardData = createMock<DataTransfer>({
            getData: (type: string) => {
                if (type === 'text/html') {
                    return html;
                }
                return type === 'text/plain' ? text : '';
            },
            types: html ? ['text/html', 'text/plain'] : ['text/plain'],
        });
        return Object.assign(new Event('paste', {bubbles: true, cancelable: true}), {clipboardData});
    };

    const pasteIntoComposer = async (text: string, html = '') => {
        renderHook(() => useHtmlPaste(textInputRef, undefined, true));
        const event = createPasteEvent(text, html);
        await act(async () => {
            document.dispatchEvent(event);
        });
    };

    beforeEach(() => {
        textInputElement = document.createElement('div');
        textInputElement.setAttribute('contenteditable', 'true');
        textInputElement.textContent = '';
        document.body.appendChild(textInputElement);
        textInputRef = {current: Object.assign(textInputElement, {isFocused: () => true})};

        const range = document.createRange();
        range.selectNodeContents(textInputElement);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
    });

    afterEach(() => {
        textInputElement.remove();
    });

    it('pastes valid HTML as Markdown with the message line break', async () => {
        // Given the clipboard has a mashed plain flavor and HTML that wraps each message
        const plainText = 'first message second message';
        const html = '<div>first message</div><div>second message</div>';

        // When the composer handles the paste, it prefers HTML that converts to real content
        await pasteIntoComposer(plainText, html);

        // Then the message boundary survives, instead of the mashed plain flavor
        expect(textInputElement.textContent).toBe('first message\nsecond message');
    });

    it('pastes text/plain when the HTML flavor is empty', async () => {
        // Given the HTML flavor is only whitespace, which used to hide a valid plain-text flavor
        // When the composer handles the paste
        await pasteIntoComposer('kept plain text', '   ');

        // Then the plain-text flavor is used instead of pasting nothing
        expect(textInputElement.textContent).toBe('kept plain text');
    });

    it('pastes text/plain when the HTML flavor is missing', async () => {
        // Given the clipboard has no text/html flavor for the composer to convert
        // When the composer handles the paste
        await pasteIntoComposer('plain only');

        // Then the plain text is pasted unchanged
        expect(textInputElement.textContent).toBe('plain only');
    });

    it('pastes text/plain for the native markdown input wrapper', async () => {
        // Given the HTML is the native markdown input wrapper, not the message the user copied
        // When the composer handles the paste
        await pasteIntoComposer('native markdown', '<p dir="ltr"><span>converted</span></p>');

        // Then the stored plain text is kept, because converting that wrapper would replace the markdown
        expect(textInputElement.textContent).toBe('native markdown');
    });
});
