import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (id: string): string => `waves.profile.${id}`;

/** Called on sign-out so the next person on this phone never sees it. */
export async function clearProfileCache(userId: string): Promise<void> {
  if (userId) await AsyncStorage.removeItem(key(userId));
}
