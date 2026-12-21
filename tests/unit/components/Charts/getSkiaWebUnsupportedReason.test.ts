import type getUnsupportedReason from '@components/Charts/SkiaWebChart/getSkiaWebUnsupportedReason.web';

type GLStub = {
    FRAGMENT_SHADER: number;
    HIGH_FLOAT: number;
    getShaderPrecisionFormat: jest.Mock;
    getExtension: jest.Mock;
    isContextLost: jest.Mock;
};

// Real WebGL enum values; the stubbed `getShaderPrecisionFormat` ignores them but keeps the call self-documenting.
const FRAGMENT_SHADER = 0x8b30;
const HIGH_FLOAT = 0x8df2;
const VALID_FORMAT: WebGLShaderPrecisionFormat = {rangeMin: 127, rangeMax: 127, precision: 23};

function makeGl(format: WebGLShaderPrecisionFormat | null, {lost = false}: {lost?: boolean} = {}): GLStub {
    return {
        FRAGMENT_SHADER,
        HIGH_FLOAT,
        getShaderPrecisionFormat: jest.fn(() => format),
        getExtension: jest.fn(() => ({loseContext: jest.fn()})),
        isContextLost: jest.fn(() => lost),
    };
}

// Mock `document.createElement` to hand back canvases whose `getContext` is stubbed. Each entry in
// `getContexts` backs one created canvas; once exhausted the last entry is reused.
function mockCanvases(getContexts: jest.Mock[]) {
    const canvases = getContexts.map((getContext) => {
        const canvas = document.createElement('canvas');
        jest.spyOn(canvas, 'getContext').mockImplementation(getContext);
        return canvas;
    });
    let index = 0;
    return jest.spyOn(document, 'createElement').mockImplementation(() => {
        const canvas = canvases.at(Math.min(index, canvases.length - 1));
        index += 1;
        if (!canvas) {
            throw new Error('mockCanvases: no canvas configured');
        }
        return canvas;
    });
}

function mockCanvas(getContext: jest.Mock) {
    return mockCanvases([getContext]);
}

describe('getSkiaWebUnsupportedReason', () => {
    let getSkiaWebUnsupportedReason: typeof getUnsupportedReason;
    let originalWebGL2: PropertyDescriptor | undefined;
    let originalWebAssembly: PropertyDescriptor | undefined;

    beforeEach(async () => {
        // jsdom omits the WebGL2 API, so define it to emulate a modern browser where CanvasKit (and this
        // probe) request a webgl2 context. Individual tests delete it to cover the legacy WebGL1 path.
        originalWebGL2 = Object.getOwnPropertyDescriptor(globalThis, 'WebGL2RenderingContext');
        originalWebAssembly = Object.getOwnPropertyDescriptor(globalThis, 'WebAssembly');
        Object.defineProperty(globalThis, 'WebGL2RenderingContext', {value: class {}, configurable: true, writable: true});
        // The probe caches a long-lived context in module scope, so reset the module between tests.
        jest.resetModules();
        getSkiaWebUnsupportedReason = (await import('@components/Charts/SkiaWebChart/getSkiaWebUnsupportedReason.web')).default;
    });

    afterEach(() => {
        if (originalWebAssembly) {
            Object.defineProperty(globalThis, 'WebAssembly', originalWebAssembly);
        } else {
            Reflect.deleteProperty(globalThis, 'WebAssembly');
        }
        if (originalWebGL2) {
            Object.defineProperty(globalThis, 'WebGL2RenderingContext', originalWebGL2);
        } else {
            Reflect.deleteProperty(globalThis, 'WebGL2RenderingContext');
        }
        jest.restoreAllMocks();
    });

    it.each([undefined, null, {}, {instantiate: false}])('should skip Skia before probing WebGL when WebAssembly is unavailable: %s', (webAssembly) => {
        // Given a browser whose security policy disables WebAssembly or its instantiate API
        Object.defineProperty(globalThis, 'WebAssembly', {value: webAssembly, configurable: true});
        const createElement = jest.spyOn(document, 'createElement');

        // When checking whether CanvasKit can load
        const reason = getSkiaWebUnsupportedReason();

        // Then report the actual missing capability without creating a WebGL context
        expect(reason).toBe('common.webAssemblyNotSupported');
        expect(createElement).not.toHaveBeenCalled();
    });

    it('should allow Skia when the WebGL2 context reports a shader precision format', () => {
        const gl = makeGl(VALID_FORMAT);
        mockCanvas(jest.fn((contextId: string) => (contextId === 'webgl2' ? gl : null)));

        expect(getSkiaWebUnsupportedReason()).toBeUndefined();
        expect(gl.getShaderPrecisionFormat).toHaveBeenCalledWith(FRAGMENT_SHADER, HIGH_FLOAT);
    });

    it('should report unsupported WebGL when a WebGL2 context cannot be created', () => {
        // CanvasKit requests webgl2 whenever the WebGL2 API exists and never falls back to webgl1, so a
        // browser that exposes the API but cannot create the context crashes with "failed to create webgl
        // context". Skip Skia instead of green-lighting a webgl1 context the renderer will not use.
        mockCanvas(jest.fn(() => null));

        expect(getSkiaWebUnsupportedReason()).toBe('common.webGLNotSupported');
    });

    it('should probe the WebGL1 context when the WebGL2 API is unavailable', () => {
        // Legacy browsers without the WebGL2 API: CanvasKit falls back to webgl1, so the probe mirrors that.
        Reflect.deleteProperty(globalThis, 'WebGL2RenderingContext');
        const gl = makeGl(VALID_FORMAT);
        mockCanvas(jest.fn((contextId: string) => (contextId === 'webgl' ? gl : null)));

        expect(getSkiaWebUnsupportedReason()).toBeUndefined();
    });

    it('should report unsupported WebGL when a live context cannot provide a shader precision format', () => {
        // The actual crash scenario: getShaderPrecisionFormat returns null on a context that is NOT lost.
        mockCanvas(jest.fn(() => makeGl(null)));

        expect(getSkiaWebUnsupportedReason()).toBe('common.webGLNotSupported');
    });

    it('should allow Skia when the null format comes from a lost context (transient, not a verdict)', () => {
        mockCanvas(jest.fn(() => makeGl(null, {lost: true})));

        expect(getSkiaWebUnsupportedReason()).toBeUndefined();
    });

    it('should allow Skia when probing throws', () => {
        jest.spyOn(document, 'createElement').mockImplementation(() => {
            throw new Error('createElement blew up');
        });

        expect(getSkiaWebUnsupportedReason()).toBeUndefined();
    });

    it('should reuse a single probe context across calls instead of creating one per call', () => {
        // Per-mount context creation churns WebGL contexts and crashes the GPU process on mobile, so the
        // probe must reuse one context.
        const createElement = mockCanvas(jest.fn(() => makeGl(VALID_FORMAT)));

        getSkiaWebUnsupportedReason();
        getSkiaWebUnsupportedReason();
        getSkiaWebUnsupportedReason();

        expect(createElement).toHaveBeenCalledTimes(1);
    });

    it('should re-check the reused context on each call so an overridden context is still detected', () => {
        const gl = makeGl(VALID_FORMAT);
        const createElement = mockCanvas(jest.fn(() => gl));

        expect(getSkiaWebUnsupportedReason()).toBeUndefined();

        // The same (reused) context now returns null, e.g. getShaderPrecisionFormat was overridden.
        gl.getShaderPrecisionFormat.mockReturnValue(null);
        expect(getSkiaWebUnsupportedReason()).toBe('common.webGLNotSupported');
        expect(createElement).toHaveBeenCalledTimes(1);
    });

    it('should recreate the probe context after the previous one is lost', () => {
        const createElement = mockCanvases([jest.fn(() => makeGl(VALID_FORMAT, {lost: true})), jest.fn(() => makeGl(VALID_FORMAT))]);

        getSkiaWebUnsupportedReason();
        getSkiaWebUnsupportedReason();

        expect(createElement).toHaveBeenCalledTimes(2);
    });
});
