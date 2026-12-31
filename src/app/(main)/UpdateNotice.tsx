import { Alert, AlertTitle, Button, Column, Row } from '@umami/react-zen';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useMessages } from '@/components/hooks';
import { REPO_URL, VERSION_CHECK } from '@/lib/constants';
import { setItem } from '@/lib/storage';
import { checkVersion, version } from '@/store/version.rune';

export function UpdateNotice({ user, config }) {
  const { t, labels, messages } = useMessages();
  const latest = version.latest;
  const hasUpdate = version.hasUpdate;
  const releaseUrl = version.releaseUrl;
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(version.checked);

  const allowUpdate =
    process.env.NODE_ENV === 'production' &&
    user?.isAdmin &&
    !config?.updatesDisabled &&
    !config?.privateMode &&
    !pathname.includes('/share/') &&
    !process.env.cloudMode &&
    !dismissed;

  function updateCheck() {
    setItem(VERSION_CHECK, { version: latest, time: Date.now() });
  }

  function handleViewClick() {
    updateCheck();
    setDismissed(true);
    open(releaseUrl || REPO_URL, '_blank');
  }

  function handleDismissClick() {
    updateCheck();
    setDismissed(true);
  }

  useEffect(() => {
    if (allowUpdate) {
      checkVersion();
    }
  }, [allowUpdate]);

  if (!allowUpdate || !hasUpdate) {
    return null;
  }

  return (
    <Column
      justifyContent="center"
      alignItems="center"
      position="fixed"
      top="10px"
      width="100%"
      zIndex={200}
      pointerEvents="none"
    >
      <Row width="600px" pointerEvents="auto">
        <Alert className="shadow-lg px-5 py-4" style={{ width: '100%' }}>
          <AlertTitle>{t(messages.newVersionAvailable, { version: `v${latest}` })}</AlertTitle>
          <Row gap="3" paddingTop="2">
            <Button variant="primary" onPress={handleViewClick}>
              {t(labels.viewDetails)}
            </Button>
            <Button onPress={handleDismissClick}>{t(labels.dismiss)}</Button>
          </Row>
        </Alert>
      </Row>
    </Column>
  );
}
