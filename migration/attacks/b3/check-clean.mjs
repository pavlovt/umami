// Deletes what a broken run left behind (only names that begin with "b3-"), and lists what is left.
import { call, token } from './lib.mjs';
for (const kind of ['websites', 'boards', 'links']) {
  const left = async () => (await call(`/${kind}?pageSize=200`, token)).data.filter(x => x.name.startsWith('b3-'));
  for (const one of await left()) await call(`/${kind}/${one.id}`, token, undefined, 'DELETE');
  console.log(kind, (await left()).length);
}
