// Loads gesture-handler's native module before the first render.
//
// GestureHandlerRootView passes `globalThis._RNGH_MODULE_ID` to its Android view, and that global
// exists only once the native module has been loaded. With inline requires (metro.config.js) nothing
// else has to load it first. Without the id the view gets -1 and the app dies at start with
// "Tried to access a non-existent registry".
import { Platform, TurboModuleRegistry } from 'react-native';

if (Platform.OS !== 'web') TurboModuleRegistry.get('RNGestureHandlerModule');
