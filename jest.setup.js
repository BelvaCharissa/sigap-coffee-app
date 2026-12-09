// Mock modul native supaya unit test jalan di Node.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-secure-store', () => {
  const isi = new Map();
  return {
    setItemAsync: jest.fn(async (k, v) => { isi.set(k, v); }),
    getItemAsync: jest.fn(async (k) => (isi.has(k) ? isi.get(k) : null)),
    deleteItemAsync: jest.fn(async (k) => { isi.delete(k); }),
  };
});
