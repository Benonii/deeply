import { transform } from 'sucrase';

export function stripTypeScript(code: string): string {
  return transform(code, { transforms: ['typescript'], disableESTransforms: true }).code;
}
