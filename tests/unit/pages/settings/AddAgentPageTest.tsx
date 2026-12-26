import {render} from '@testing-library/react-native';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {AGENT_AVATARS} from '@libs/Avatars/AgentAvatarCatalog';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AddAgentPage from '@pages/settings/Agents/DynamicAddAgentPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PolicyEmployeeList} from '@src/types/onyx';

import type HybridAppModuleType from '@expensify/react-native-hybrid-app/src/types';
import type {ValueOf} from 'type-fest';

import React from 'react';

import createMock from '../../../utils/createMock';

const OWNER_ACCOUNT_ID = 999;
const OWNER_LOGIN = 'owner@test.com';
const OPTIMISTIC_REPORT_ID = '4567890123456789';

const mockTranslate = jest.fn().mockImplementation((key: string, param?: string) => (param !== undefined ? `${key}(${param})` : key));
let resolveOptimisticPersonalDetail: (() => void) | undefined;
const mockCreateAgent = jest.fn<{optimisticAccountID: number; avatarURI: string | undefined; optimisticReportID: string; optimisticPersonalDetailPromise: Promise<void>}, unknown[]>(() => ({
    optimisticAccountID: -123456,
    avatarURI: undefined,
    optimisticReportID: OPTIMISTIC_REPORT_ID,
    optimisticPersonalDetailPromise: new Promise((resolve) => {
        resolveOptimisticPersonalDetail = resolve;
    }),
}));
const mockCreateCompanyAgent = jest.fn<{optimisticAccountID: number; avatarURI: string | undefined; optimisticReportID: string; optimisticPersonalDetailPromise: Promise<void>}, unknown[]>(
    () => ({
        optimisticAccountID: -123456,
        avatarURI: undefined,
        optimisticReportID: OPTIMISTIC_REPORT_ID,
        optimisticPersonalDetailPromise: new Promise((resolve) => {
            resolveOptimisticPersonalDetail = resolve;
        }),
    }),
);
const mockSetNewAgentAvatarPreset = jest.fn<void, unknown[]>();
const mockClearNewAgentAvatarDraft = jest.fn<void, unknown[]>();
const mockClearNewAgentTemplate = jest.fn<void, unknown[]>();
let mockAvatarDraft: {customExpensifyAvatarID?: string; uploadedAvatar?: {uri: string; name: string; type: string}} | undefined;
let mockIsNarrowLayout = true;
let mockTemplate: {name: string; prompt: string; avatarID: string} | undefined;
let mockPolicy: {id: string; policyAccountID: number; employeeList: PolicyEmployeeList} | undefined;

jest.mock('@userActions/Agent', () => ({
    createAgent: (...args: unknown[]) => mockCreateAgent(...args),
    createCompanyAgent: (...args: unknown[]) => mockCreateCompanyAgent(...args),
    setNewAgentAvatarPreset: (...args: unknown[]) => mockSetNewAgentAvatarPreset(...args),
    clearNewAgentAvatarDraft: (...args: unknown[]) => mockClearNewAgentAvatarDraft(...args),
    clearNewAgentTemplate: (...args: unknown[]) => mockClearNewAgentTemplate(...args),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn<ReturnType<HybridAppModuleType['isHybridApp']>, Parameters<HybridAppModuleType['isHybridApp']>>(() => false),
    },
}));

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: mockTranslate})));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({})));
jest.mock('@hooks/useVerifyAccountAndResume', () => jest.fn());

jest.mock('@hooks/useTheme', () => jest.fn(() => ({textLight: '#fff', colorScheme: 'light'})));

jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => ({}),
                },
            ),
    ),
);

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: jest.fn(() => ({AiBot: 1})),
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({Pencil: 1})),
}));

jest.mock('@hooks/useOnyx', () => {
    const onyxKeys = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS').default;
    return {
        __esModule: true,
        default: jest.fn((key: string) => {
            if (key === onyxKeys.AGENT_NEW_AVATAR_DRAFT) {
                return [mockAvatarDraft, {status: 'loaded'}] as const;
            }
            if (key === onyxKeys.NEW_AGENT_TEMPLATE) {
                return [mockTemplate, {status: 'loaded'}] as const;
            }
            if (key.startsWith(onyxKeys.COLLECTION.POLICY)) {
                return [mockPolicy, {status: 'loaded'}] as const;
            }
            return [undefined, {status: 'loaded'}] as const;
        }),
    };
});

jest.mock('@libs/getIsNarrowLayout', () => ({
    __esModule: true,
    default: () => mockIsNarrowLayout,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
}));

const mockAddListener = jest.fn<() => void, [string, (...args: unknown[]) => void]>(() => jest.fn());

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        useIsFocused: () => true,
        useRoute: jest.fn(() => ({name: '', key: '', params: {}})),
        useNavigation: () => ({addListener: mockAddListener}),
    };
});

/** Renders the page and returns the `beforeRemove` handler registered via `useBeforeRemove`. */
function captureBeforeRemoveHandler(routeParams: AddAgentRouteProp['params'] = {}): (() => void) | undefined {
    let beforeRemoveHandler: (() => void) | undefined;
    mockAddListener.mockImplementation((event, handler) => {
        if (event === 'beforeRemove') {
            beforeRemoveHandler = handler as () => void;
        }
        return jest.fn();
    });
    renderAddAgentPage(routeParams);
    return beforeRemoveHandler;
}

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

const mockScrollWithKeyboard = jest.fn();
jest.mock('@hooks/useKeyboardDrivenScroll', () => jest.fn(() => mockScrollWithKeyboard));
jest.mock('@hooks/useScrollOnKeyboardReopen', () => jest.fn(() => jest.fn()));

let mockFormOnSubmit: ((values: {firstName: string; prompt: string; role?: ValueOf<typeof CONST.POLICY.ROLE>}) => void) | undefined;
let mockShouldScrollChildToFocus: boolean | undefined;

jest.mock('@components/Form/FormProvider', () => {
    function MockFormProvider({
        children,
        onSubmit,
        shouldScrollChildToFocus,
    }: {
        children: React.ReactNode;
        onSubmit: (values: {firstName: string; prompt: string}) => void;
        shouldScrollChildToFocus?: boolean;
    }) {
        mockFormOnSubmit = onSubmit;
        mockShouldScrollChildToFocus = shouldScrollChildToFocus;
        return children;
    }
    return MockFormProvider;
});

const mockInputWrapperProps = jest.fn<void, [{inputID: string; maxLength?: number}]>();
const mockInputRefs: Record<string, unknown> = {};
const mockInputOnFocus: Record<string, (() => void) | undefined> = {};
const mockInputOnValueChange: Record<string, ((value: unknown) => void) | undefined> = {};

jest.mock('@components/Form/InputWrapper', () => {
    function MockInputWrapper({
        inputID,
        defaultValue,
        maxLength,
        ref,
        onFocus,
        onValueChange,
    }: {
        inputID: string;
        defaultValue?: string;
        maxLength?: number;
        ref?: unknown;
        onFocus?: () => void;
        onValueChange?: (value: unknown) => void;
    }) {
        mockInputWrapperProps({inputID, maxLength});
        mockInputRefs[inputID] = ref;
        mockInputOnFocus[inputID] = onFocus;
        mockInputOnValueChange[inputID] = onValueChange;
        return `${inputID}::${defaultValue ?? ''}`;
    }
    return MockInputWrapper;
});

let mockAvatarOnPress: (() => void) | undefined;

jest.mock('@components/AvatarButtonWithIcon', () => {
    function MockAvatarButtonWithIcon({onPress}: {onPress?: () => void}) {
        mockAvatarOnPress = onPress;
        return null;
    }
    return MockAvatarButtonWithIcon;
});

const mockNavigate = jest.mocked(Navigation.navigate);
const mockRevealRouteBeforeDismissingModal = jest.mocked(Navigation.revealRouteBeforeDismissingModal);
const mockUseCurrentUserPersonalDetails = jest.mocked(useCurrentUserPersonalDetails);
const mockUseOnyx = jest.mocked(useOnyx);
const mockVerifyAccountAndResume = jest.fn<void, [submitAgent?: () => void]>();

function getRevealAfterTransition(): () => void {
    const afterTransition = mockRevealRouteBeforeDismissingModal.mock.calls.at(0)?.[1]?.afterTransition;
    if (!afterTransition) {
        throw new Error('Expected reveal afterTransition callback');
    }
    return afterTransition;
}

type AddAgentRouteProp = PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_ADD>;

function makeRoute(params: AddAgentRouteProp['params'] = {}): AddAgentRouteProp {
    return createMock<AddAgentRouteProp>({name: SCREENS.SETTINGS.AGENTS.DYNAMIC_ADD, key: '', params});
}

function renderAddAgentPage(routeParams: AddAgentRouteProp['params'] = {}) {
    return render(
        <AddAgentPage
            route={makeRoute(routeParams)}
            navigation={createMock<React.ComponentProps<typeof AddAgentPage>['navigation']>({})}
        />,
    );
}

describe('AddAgentPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockAvatarDraft = undefined;
        mockIsNarrowLayout = true;
        mockTemplate = undefined;
        mockPolicy = undefined;
        mockUseCurrentUserPersonalDetails.mockReturnValue({accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN});
        jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: true, verifyAccountAndResume: mockVerifyAccountAndResume});
        mockAvatarOnPress = undefined;
        resolveOptimisticPersonalDetail = undefined;
    });

    it("keeps Android's own scroll to the focused input, for Tab and for a window shorter than the prompt", () => {
        // Given the Build custom agent form, whose prompt leaves a window shorter than itself, e.g. landscape, to Android's own scroll to the caret
        // When the page renders
        renderAddAgentPage();

        // Then the form keeps the default, so Android also brings the name, avatar, Role and Create agent into view on hardware Tab
        expect(mockShouldScrollChildToFocus).toBeUndefined();
    });

    it('scrolls to the prompt again when Android reopens the keyboard without a new focus', () => {
        // Given the Build custom agent form
        renderAddAgentPage();

        // When Back closes the keyboard and a tap on the still-focused prompt reopens it, which sends no focus event
        const [promptRef, scrollToReopenedInput, isActive] = jest.mocked(useScrollOnKeyboardReopen).mock.lastCall ?? [];
        scrollToReopenedInput?.(false);

        // Then the prompt's own ref is watched, and the prompt goes to the keyboard-driven scroll again so Create agent is back above the keyboard
        expect(isActive).toBe(true);
        expect(promptRef).toBe(mockInputRefs.prompt);
        expect(mockScrollWithKeyboard).toHaveBeenLastCalledWith(0, {shouldIgnoreEarlierDrag: true, minVisibleHeight: 0});
    });

    it('brings the prompt back on typing, once the user dragged it away', () => {
        // Given the Build custom agent form
        renderAddAgentPage();
        mockScrollWithKeyboard.mockClear();

        // When the user types in the prompt, which sends no focus event
        mockInputOnValueChange.prompt?.('New text');

        // Then the prompt asks for a scroll that only runs after a drag, so typing in place leaves the form still
        expect(mockScrollWithKeyboard).toHaveBeenLastCalledWith(0, {shouldScrollOnlyAfterDrag: true, minVisibleHeight: 0});
    });

    it('renders page title', () => {
        const {toJSON} = renderAddAgentPage();

        expect(JSON.stringify(toJSON())).toContain('addAgentPage.title');
    });

    it('translates default agent name using current user displayName', () => {
        mockUseCurrentUserPersonalDetails.mockReturnValue({accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN, displayName: 'Nicolas'});

        renderAddAgentPage();

        expect(mockTranslate).toHaveBeenCalledWith('addAgentPage.defaultAgentName', 'Nicolas');
    });

    it('sets default agent name as InputWrapper defaultValue when displayName exists', () => {
        mockUseCurrentUserPersonalDetails.mockReturnValue({accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN, displayName: 'Nicolas'});

        const {toJSON} = renderAddAgentPage();

        expect(JSON.stringify(toJSON())).toContain('firstName::addAgentPage.defaultAgentName(Nicolas)');
    });

    it('sets no default agent name when displayName is absent', () => {
        const {toJSON} = renderAddAgentPage();

        expect(JSON.stringify(toJSON())).toContain('firstName::');
        expect(mockTranslate).not.toHaveBeenCalledWith('addAgentPage.defaultAgentName', expect.anything());
    });

    it('always sets default prompt regardless of displayName', () => {
        renderAddAgentPage();

        expect(mockTranslate).toHaveBeenCalledWith('addAgentPage.defaultPrompt');
    });

    it('sets default prompt as InputWrapper defaultValue', () => {
        const {toJSON} = renderAddAgentPage();

        expect(JSON.stringify(toJSON())).toContain('prompt::addAgentPage.defaultPrompt');
    });

    it('allows a prompt longer than a chat comment', () => {
        // Given the agent builder, whose markdown prompt input otherwise falls back to the chat comment limit
        // When the page renders
        renderAddAgentPage();

        // Then the prompt input uses the agent prompt limit, so a prompt longer than a chat comment is not cut off
        expect(mockInputWrapperProps).toHaveBeenCalledWith({inputID: 'prompt', maxLength: CONST.AGENT_PROMPT_MAX_LENGTH});
    });

    it('seeds a random default avatar into the draft on mount when it is empty', () => {
        renderAddAgentPage();

        expect(mockUseOnyx).toHaveBeenCalledWith(ONYXKEYS.AGENT_NEW_AVATAR_DRAFT);
        expect(mockSetNewAgentAvatarPreset).toHaveBeenCalledTimes(1);
        expect(AGENT_AVATARS.isAvatarID(mockSetNewAgentAvatarPreset.mock.calls.at(0)?.at(0))).toBe(true);
    });

    it('navigates to the avatar picker without an extra write when the avatar is pressed', () => {
        renderAddAgentPage();

        // Ignore the on-mount seed; pressing the avatar must only navigate.
        mockSetNewAgentAvatarPreset.mockClear();
        mockAvatarOnPress?.();

        expect(mockSetNewAgentAvatarPreset).not.toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.AGENT_ADD_AVATAR.getRoute()));
    });

    it('does not seed a default when a draft already exists (e.g. after a refresh)', () => {
        mockAvatarDraft = {customExpensifyAvatarID: 'bot-avatar--blue'};

        renderAddAgentPage();

        expect(mockSetNewAgentAvatarPreset).not.toHaveBeenCalled();
    });

    it('seeds the template avatar into the draft on mount when opened from a template', () => {
        mockTemplate = {name: 'Cheapskate Charlie', prompt: 'Reject pricey expenses.', avatarID: 'bot-avatar--blue'};

        renderAddAgentPage();

        expect(mockSetNewAgentAvatarPreset).toHaveBeenCalledTimes(1);
        expect(mockSetNewAgentAvatarPreset.mock.calls.at(0)?.at(0)).toBe('bot-avatar--blue');
    });

    it('pre-fills the name and prompt inputs from the template when opened from one', () => {
        mockTemplate = {name: 'Cheapskate Charlie', prompt: 'Reject pricey expenses.', avatarID: 'bot-avatar--blue'};

        const {toJSON} = renderAddAgentPage();

        expect(JSON.stringify(toJSON())).toContain('firstName::Cheapskate Charlie');
        expect(JSON.stringify(toJSON())).toContain('prompt::Reject pricey expenses.');
    });

    it('resets the avatar draft when the flow is closed without saving', () => {
        mockAvatarDraft = {customExpensifyAvatarID: 'bot-avatar--blue'};

        const beforeRemoveHandler = captureBeforeRemoveHandler();
        beforeRemoveHandler?.();

        expect(mockClearNewAgentAvatarDraft).toHaveBeenCalledTimes(1);
    });

    it('does not reset the avatar draft on close after submitting', () => {
        mockAvatarDraft = {customExpensifyAvatarID: 'bot-avatar--blue'};

        const beforeRemoveHandler = captureBeforeRemoveHandler();
        mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});
        beforeRemoveHandler?.();

        expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();
    });

    describe('submit branching', () => {
        beforeEach(() => {
            mockFormOnSubmit = undefined;
            mockAvatarDraft = {customExpensifyAvatarID: 'bot-avatar--blue'};
        });

        it('creates the agent with the owner accountID and login, then navigates to the optimistic DM report after the personal detail is written', async () => {
            renderAddAgentPage({});

            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});

            expect(mockCreateAgent).toHaveBeenCalledWith('Bot', 'Reject gambling.', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue', undefined, undefined);
            expect(mockClearNewAgentTemplate).toHaveBeenCalledTimes(1);
            expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();
            expect(mockRevealRouteBeforeDismissingModal).not.toHaveBeenCalled();
            resolveOptimisticPersonalDetail?.();
            await Promise.resolve();
            expect(mockRevealRouteBeforeDismissingModal).toHaveBeenCalledWith(
                ROUTES.REPORT_WITH_ID.getRoute(OPTIMISTIC_REPORT_ID, undefined, undefined, ROUTES.SETTINGS_AGENTS),
                expect.anything(),
            );
            expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();
            getRevealAfterTransition()();
            expect(mockClearNewAgentAvatarDraft).toHaveBeenCalledTimes(1);
        });

        it('creates the submitted personal agent after the owner verifies their primary login', () => {
            // Given an unverified owner with a name, instructions, and avatar for their agent
            jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: false, verifyAccountAndResume: mockVerifyAccountAndResume});
            renderAddAgentPage();

            // When the owner submits, keep the draft while they verify
            mockFormOnSubmit?.({firstName: 'Travel', prompt: 'Check my travel expenses.'});
            expect(mockVerifyAccountAndResume).toHaveBeenCalledTimes(1);
            expect(mockCreateAgent).not.toHaveBeenCalled();
            expect(mockClearNewAgentTemplate).not.toHaveBeenCalled();
            expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();

            // Then successful verification creates the original agent without a second submit
            const resume = jest.mocked(useVerifyAccountAndResume).mock.lastCall?.[0];
            resume?.(mockVerifyAccountAndResume.mock.lastCall?.[0]);
            expect(mockCreateAgent).toHaveBeenCalledTimes(1);
            expect(mockCreateAgent).toHaveBeenCalledWith('Travel', 'Check my travel expenses.', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue', undefined, undefined);
        });

        it('creates a workspace agent for an unverified admin', async () => {
            // Given an unverified workspace admin
            jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: false, verifyAccountAndResume: mockVerifyAccountAndResume});
            mockPolicy = {id: 'POL_42', policyAccountID: 5444, employeeList: {[OWNER_LOGIN]: {role: CONST.POLICY.ROLE.ADMIN}}};

            renderAddAgentPage({policyID: 'POL_42'});

            // When the admin submits the workspace agent
            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.', role: CONST.POLICY.ROLE.ADMIN});

            // Then the agent is created on the workspace immediately
            expect(mockVerifyAccountAndResume).not.toHaveBeenCalled();
            expect(mockCreateCompanyAgent).toHaveBeenCalledWith(
                OWNER_ACCOUNT_ID,
                OWNER_LOGIN,
                'Reject gambling.',
                mockPolicy,
                CONST.POLICY.ROLE.ADMIN,
                'Bot',
                'bot-avatar--blue',
                undefined,
                undefined,
            );
            resolveOptimisticPersonalDetail?.();
            await Promise.resolve();
            expect(mockRevealRouteBeforeDismissingModal).toHaveBeenCalledWith(
                ROUTES.REPORT_WITH_ID.getRoute(OPTIMISTIC_REPORT_ID, undefined, undefined, ROUTES.WORKSPACE_AGENTS.getRoute('POL_42')),
                expect.anything(),
            );
            expect(getRevealAfterTransition()).toEqual(expect.any(Function));
        });

        it('keeps an uploaded avatar visible until the wide-layout DM replaces the builder', async () => {
            // Given a wide layout with an uploaded avatar in the builder
            mockIsNarrowLayout = false;
            mockAvatarDraft = {uploadedAvatar: {uri: 'file://photo.jpg', name: 'photo.jpg', type: 'image/jpeg'}};
            renderAddAgentPage({});

            // When the agent is submitted, the builder remains visible until navigation starts
            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});

            // Then its avatar draft must remain available while the builder is on screen
            expect(mockRevealRouteBeforeDismissingModal).not.toHaveBeenCalled();
            expect(mockNavigate).not.toHaveBeenCalled();
            expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();

            // When the personal detail is written, replace the builder with the DM
            resolveOptimisticPersonalDetail?.();
            await Promise.resolve();
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.AGENT_REPORT.getRoute(OPTIMISTIC_REPORT_ID), expect.objectContaining({forceReplace: true}));
            expect(mockClearNewAgentAvatarDraft).not.toHaveBeenCalled();

            // Then clear the avatar draft only once the transition no longer shows the builder
            mockNavigate.mock.calls.at(0)?.[1]?.afterTransition?.();
            expect(mockClearNewAgentAvatarDraft).toHaveBeenCalledTimes(1);
        });

        it('does not navigate to the DM when the builder is left before the personal detail is written', async () => {
            // Given a submitted agent whose personal detail write is still pending
            const beforeRemoveHandler = captureBeforeRemoveHandler();
            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});

            // When the user backs out of the builder before the write resolves
            beforeRemoveHandler?.();
            resolveOptimisticPersonalDetail?.();
            await Promise.resolve();

            // Then the user stays where they went and the avatar draft is still cleared
            expect(mockRevealRouteBeforeDismissingModal).not.toHaveBeenCalled();
            expect(mockNavigate).not.toHaveBeenCalled();
            expect(mockClearNewAgentAvatarDraft).toHaveBeenCalledTimes(1);
        });

        it('creates the agent with the persisted preset when no photo was uploaded', () => {
            renderAddAgentPage({});

            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});

            expect(mockCreateAgent).toHaveBeenCalledWith('Bot', 'Reject gambling.', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue', undefined, undefined);
        });

        it('creates the agent with the reconstructed uploaded file when a photo was uploaded', () => {
            mockAvatarDraft = {uploadedAvatar: {uri: 'file://photo.jpg', name: 'photo.jpg', type: 'image/jpeg'}};

            renderAddAgentPage({});
            mockFormOnSubmit?.({firstName: 'Bot', prompt: 'Reject gambling.'});

            const [, , , , presetArg, fileArg, uriArg] = mockCreateAgent.mock.calls.at(0) ?? [];
            expect(presetArg).toBeUndefined();
            expect(fileArg).toBeDefined();
            expect(uriArg).toBe('file://photo.jpg');
        });
    });
});
