import AsyncStorage from '@react-native-async-storage/async-storage';
import Parse from 'parse/react-native.js';

const appId = process.env.EXPO_PUBLIC_PARSE_APP_ID ?? '';
const jsKey = process.env.EXPO_PUBLIC_PARSE_JS_KEY ?? '';

/** False until the keys are filled in mobile/.env */
export const isConfigured = appId.length > 0 && jsKey.length > 0;

if (isConfigured) {
  Parse.setAsyncStorage(AsyncStorage);
  Parse.initialize(appId, jsKey);
  Parse.serverURL = process.env.EXPO_PUBLIC_PARSE_SERVER_URL || 'https://parseapi.back4app.com';
}
export default Parse;
