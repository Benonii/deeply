export function readProgressQueryInput(deviceId: string, isAuthLoading: boolean): { deviceId: string } | 'skip' {
  return isAuthLoading ? 'skip' : { deviceId };
}
