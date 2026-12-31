import { $state } from '@re-runes/react';
import semver from 'semver';
import { CURRENT_VERSION, UPDATES_URL, VERSION_CHECK } from '@/lib/constants';
import { getItem } from '@/lib/storage';

export const version = $state({
  current: CURRENT_VERSION as string,
  latest: null as string | null,
  hasUpdate: false,
  checked: false,
  releaseUrl: null as string | null,
});

export async function checkVersion() {
  const current = version.current;

  const data = await fetch(`${UPDATES_URL}?v=${current}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  }).then(res => {
    if (res.ok) {
      return res.json();
    }

    return null;
  });

  if (!data) {
    return;
  }

  const { latest, url } = data;
  const lastCheck = getItem(VERSION_CHECK);

  const hasUpdate = !!(latest && lastCheck?.version !== latest && semver.gt(latest, current));

  version.current = current;
  version.latest = latest;
  version.hasUpdate = hasUpdate;
  version.checked = true;
  version.releaseUrl = url;
}
