// `__mocks__/react-native.ts` registers the React Native mock with `jest.doMock` the first time it is loaded, so the
// first module to import `react-native` receives that file's empty exports and not the mock. Loading it here keeps
// that first import out of the tests.
import 'react-native';
