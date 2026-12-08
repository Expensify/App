import type {GoogleSignin as GoogleSigninModule, NativeModuleError, SignInResponse} from '@react-native-google-signin/google-signin';

const signInResponse: SignInResponse = {
    type: 'success',
    data: {
        idToken: 'mockIdToken',
        serverAuthCode: null,
        scopes: [],
        user: {
            id: 'mockId',
            email: 'mockEmail',
            name: 'mockFullName',
            givenName: 'mockGivenName',
            familyName: 'mockFamilyName',
            photo: null,
        },
    },
};

const GoogleSignin: Pick<typeof GoogleSigninModule, 'configure' | 'signIn' | 'signOut'> = {
    configure: jest.fn(),
    signIn: jest.fn(() => Promise.resolve(signInResponse)),
    signOut: jest.fn(() => Promise.resolve(null)),
};

function isCancelledResponse(response: SignInResponse) {
    return response.type === 'cancelled';
}

function isErrorWithCode(error: unknown): error is NativeModuleError {
    return typeof error === 'object' && error !== null && 'code' in error;
}

export {GoogleSignin, isCancelledResponse, isErrorWithCode};
