import {beforeEach, describe, expect, mock, spyOn, test} from 'bun:test';

import {setImmediate} from 'node:timers/promises';

const tools = await import('@rock-js/tools');
const simulator = {
    name: 'Test simulator',
    udid: 'simulator-id',
    type: 'simulator',
    state: 'Booted',
};
const phone = {
    readableName: 'Test phone',
    deviceId: 'phone-id',
    type: 'phone',
    connected: true,
};
const xcodePackagerSetting = 'RCT_NO_LAUNCH_PACKAGER=1';
const projectRoot = process.cwd();
let events;
let hasDevice;
let serverAlreadyRunning;
let nativeStarted;
let nativeFinished;
let serverReady;
let selectPort;
let runRepack;
let xcodeArgs;

function buildNativeApp() {
    events.push('native build');
    nativeStarted.resolve();
    return nativeFinished.promise;
}

mock.module('@rock-js/tools', () => ({
    ...tools,
    formatArtifactName: async () => undefined,
    getBinaryPath: async () => undefined,
    isInteractive: () => false,
    isDevServerRunning: async () => (serverAlreadyRunning ? {status: 'running', root: projectRoot} : {status: 'not_running'}),
    findDevServerPort: (...args) => selectPort(...args),
    spawn: buildNativeApp,
}));
mock.module('@callstack/repack/commands/rspack', () => ({
    default: [{name: 'start', func: (...args) => runRepack(...args)}],
}));
mock.module('../../node_modules/@rock-js/platform-apple-helpers/dist/src/lib/utils/listDevices.js', () => ({
    listDevicesAndSimulators: async () => (hasDevice ? [simulator] : []),
}));
mock.module('../../node_modules/@rock-js/platform-apple-helpers/dist/src/lib/utils/getInfo.js', () => ({
    getInfo: async () => ({schemes: ['App'], configurations: ['Debug']}),
}));
mock.module('../../node_modules/@rock-js/platform-apple-helpers/dist/src/lib/commands/build/buildProject.js', () => ({
    buildProject: async ({args}) => {
        xcodeArgs = args.extraParams;
        await buildNativeApp();
    },
}));
mock.module('../../node_modules/@rock-js/platform-apple-helpers/dist/src/lib/commands/run/getBuildSettings.js', () => ({
    getBuildSettings: async () => ({appPath: 'App.app'}),
}));
mock.module('../../node_modules/@rock-js/platform-apple-helpers/dist/src/lib/commands/run/runOnSimulator.js', () => ({
    launchSimulator: async () => {},
    runOnSimulator: async () => events.push('app launch'),
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/adb.js', () => ({
    getAdbPath: () => 'adb',
    getDevices: async () => (hasDevice ? [phone.deviceId] : []),
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/listAndroidDevices.js', () => ({
    listAndroidDevices: async () => (hasDevice ? [phone] : []),
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/tryLaunchEmulator.js', () => ({
    tryLaunchEmulator: async () => undefined,
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/findOutputFile.js', () => ({
    findOutputFile: async () => undefined,
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/tryInstallAppOnDevice.js', () => ({
    tryInstallAppOnDevice: async () => {},
}));
mock.module('../../node_modules/@rock-js/platform-android/dist/src/lib/commands/runAndroid/tryLaunchAppOnDevice.js', () => ({
    tryLaunchAppOnDevice: async () => {
        events.push('app launch');
        return {applicationIdWithSuffix: 'com.example.app'};
    },
}));

// These tests exercise Rock internals that are not exposed by the packages' export maps.
const {startDevServer} = await import(new URL('./lib/pluginRepack.js', import.meta.resolve('@rock-js/plugin-repack')).href);
const {createRun} = await import(new URL('./lib/commands/run/createRun.js', import.meta.resolve('@rock-js/platform-apple-helpers')).href);
const {runAndroid} = await import(new URL('./lib/commands/runAndroid/runAndroid.js', import.meta.resolve('@rock-js/platform-android')).href);
const runners = {
    iOS: (args) =>
        createRun({
            platformName: 'ios',
            args,
            projectRoot,
            projectConfig: {
                sourceDir: projectRoot,
                xcodeProject: {name: 'App.xcworkspace', isWorkspace: true},
            },
            startDevServer,
        }),
    Android: (args) =>
        runAndroid(
            {
                sourceDir: projectRoot,
                appName: 'app',
                applicationId: 'com.example.app',
            },
            args,
            projectRoot,
            undefined,
            undefined,
            startDevServer,
        ),
};

beforeEach(() => {
    events = [];
    hasDevice = true;
    serverAlreadyRunning = false;
    xcodeArgs = undefined;
    nativeStarted = Promise.withResolvers();
    nativeFinished = Promise.withResolvers();
    serverReady = Promise.withResolvers();
    selectPort = mock(async () => ({
        port: '8081',
        startDevServer: !serverAlreadyRunning,
    }));
    runRepack = mock(async (positionalArgs, config, args) => {
        events.push('server initialization');
        await serverReady.promise;
        args.deferInteractions(() => events.push('server keyboard shortcuts'));
    });
});

describe.each(Object.entries(runners))('%s', (platform, run) => {
    test('starts initialization during the build and waits for readiness before launching', async () => {
        // Given both initialization and the native build are paused.
        const running = run({devServer: true});
        await nativeStarted.promise;

        // When the native build finishes first.
        expect(events).toEqual(['server initialization', 'native build']);
        nativeFinished.resolve();
        await Promise.race([running, setImmediate()]);
        expect(events).toEqual(['server initialization', 'native build']);
        serverReady.resolve();
        await running;

        // Then Rock launches once and lets Re.Pack take over the keyboard.
        expect(selectPort).toHaveBeenCalledTimes(1);
        expect(runRepack.mock.calls[0][2].warmupPlatform).toBe(platform.toLowerCase());
        expect(events).toEqual(['server initialization', 'native build', 'app launch', 'server keyboard shortcuts']);
        if (platform === 'iOS') {
            expect(xcodeArgs).toContain(xcodePackagerSetting);
        }
    });

    test.each([false, true])('starts no new server when disabled or already running (enabled: %s)', async (devServer) => {
        // Given an existing server can serve the app when requested.
        serverAlreadyRunning = true;
        nativeFinished.resolve();
        const requestWarmup = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, {status: 204}));

        // When running with or without the opt-in flag.
        try {
            await run({devServer});

            // Then device launch proceeds without a second Re.Pack instance.
            expect(selectPort).toHaveBeenCalledTimes(devServer ? 1 : 0);
            expect(runRepack).not.toHaveBeenCalled();
            expect(requestWarmup).toHaveBeenCalledTimes(devServer ? 1 : 0);
            if (devServer) {
                expect(requestWarmup).toHaveBeenCalledWith(`http://localhost:8081/api/rock/warmup/${platform.toLowerCase()}`, expect.objectContaining({method: 'POST'}));
            }
            expect(events).toEqual(['native build', 'app launch']);
            if (platform === 'iOS') {
                expect(xcodeArgs?.includes(xcodePackagerSetting) ?? false).toBe(devServer);
            }
        } finally {
            requestWarmup.mockRestore();
        }
    });

    test('does not initialize the server for invalid arguments', async () => {
        // Given the requested local app artifact does not exist.
        // When Rock validates the binary path.
        await expect(run({devServer: true, binaryPath: 'missing-native-app'})).rejects.toThrow('file was not found');

        // Then neither startup nor the native build begins.
        expect(selectPort).not.toHaveBeenCalled();
        expect(events).toEqual([]);
    });

    test('does not initialize the server when no device is available', async () => {
        // Given there is no iOS destination or Android device to launch.
        hasDevice = false;
        nativeFinished.resolve();

        // When Rock tries to run the app.
        if (platform === 'iOS') {
            await expect(run({devServer: true})).rejects.toThrow('No devices or simulators detected');
        } else {
            await run({devServer: true});
        }

        // Then no port is opened and no launch is attempted.
        expect(selectPort).not.toHaveBeenCalled();
        expect(events).not.toContain('app launch');
    });

    test('reports an early server failure after launching the app', async () => {
        // Given Re.Pack rejects before the native build completes.
        const running = run({devServer: true});
        await nativeStarted.promise;
        serverReady.reject(new Error('Server failed to listen'));
        await setImmediate();

        // When the build finishes.
        nativeFinished.resolve();

        // Then Rock still launches the app, surfaces the startup error, and leaves the keyboard available.
        await expect(running).rejects.toThrow('Server failed to listen');
        expect(events).toEqual(['server initialization', 'native build', 'app launch']);
    });

    test('propagates a native build failure without waiting for the server', async () => {
        // Given the server is still initializing.
        const running = run({devServer: true});
        await nativeStarted.promise;

        // When the native build fails.
        nativeFinished.reject(Object.assign(new Error('Build failed'), {stderr: '', stdout: ''}));

        // Then Rock returns the native failure without waiting for the server or attempting app launch.
        await expect(running).rejects.toThrow(/failed/i);
        expect(events).toEqual(['server initialization', 'native build']);
    });
});
