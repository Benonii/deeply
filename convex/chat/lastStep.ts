export function endInWords(stepLimit: number) {
  return ({ stepNumber }: { stepNumber: number }) =>
    stepNumber === stepLimit - 1 ? { toolChoice: 'none' as const } : undefined;
}
