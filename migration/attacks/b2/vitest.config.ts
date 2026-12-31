import { mergeConfig } from 'vitest/config';
import base from '../../../vitest.config';

const config = mergeConfig(base, {});
config.test.include = ['migration/attacks/b2/*.attack.tsx'];
config.test.setupFiles = [];
export default config;
