import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  readValue(key: string): string | null;
  saveValue(key: string, text: string): void;
  removeValue(key: string): void;
  createRandomBytes(byteCount: number): number[];
}

export default TurboModuleRegistry.getEnforcing<Spec>('Device');
