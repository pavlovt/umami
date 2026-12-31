// Two writes of one action at once.
import { createAction } from '../../../node_modules/torioki/dist/reactive.js';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const make = () => createAction(() => () => {})({}, async ([ms, ok]) => { await sleep(ms); if (!ok) throw new Error('no'); return 'yes'; });
// As `mutateAsync` of src/components/hooks/queries/useUpdateAction.ts
const mutateAsync = async (write, input) => { const answer = await write.run(input); if (write.error) throw write.error; return answer; };
const show = async (name, a, b) => {
  const write = make();
  const both = await Promise.allSettled([mutateAsync(write, a), mutateAsync(write, b)]);
  console.log(name, both.map(r => (r.status === 'rejected' ? 'REJECTED' : `resolved with ${r.value}`)).join(' | '));
};
await show('first fails slowly, second succeeds:', [80, false], [20, true]);
await show('first succeeds slowly, second fails:', [80, true], [20, false]);
