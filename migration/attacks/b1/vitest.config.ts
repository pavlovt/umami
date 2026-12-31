import { mergeConfig } from 'vitest/config';
import base from '../../../vitest.config';

const config = mergeConfig(base, {});
config.test.include = ['migration/attacks/b1/*.attack.tsx'];
export default config;
