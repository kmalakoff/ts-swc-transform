import assigned from './assigned.cts';
import main, { first, second } from './exports.cts';
import { left, right } from './named.cts';
import plain from './plain.cjs';
import typed from './typed.cts';

export const values: string[] = [main(), first, second, left, right, assigned.assigned, plain.plain, typed.typed];
