import {
  Button,
  Column,
  Form,
  FormField,
  FormSubmitButton,
  Loading,
  Row,
  Switch,
  TextField,
} from '@umami/react-zen';
import { useState } from 'react';
import { useConfig, useMessages, useResource, useUpdateAction } from '@/components/hooks';
import { ThemeModeSelector } from '@/components/input/ThemeModeSelector';

export function SimpleShareEditForm({
  shareId,
  onSave,
  onClose,
}: {
  shareId: string;
  onSave?: () => void;
  onClose?: () => void;
}) {
  const { t, labels, getErrorMessage } = useMessages();
  const config = useConfig();
  // Asked each time the form is opened, as the effect this was did: the form reads its values once.
  const { data: share, isFetching } = useResource(`/share/id/${shareId}`, null, {
    staleTime: 0,
    tags: ['shares'],
  });
  const { mutateAsync, isPending, error, touch } = useUpdateAction(`/share/id/${shareId}`);

  const getUrl = (slug: string) => {
    return `${config?.cloudMode ? process.env.cloudUrl : window?.location.origin}${process.env.basePath || ''}/share/${slug}`;
  };

  const handleSubmit = async (data: { name: string; allowFilter?: boolean; theme?: string }) => {
    // A failure is in `error`, which the form shows.
    // Not in `onSuccess`: that is dropped when the dialog is closed while the write runs, and the
    // lists of shares have to hear of it all the same, as they did before the port.
    const saved = await mutateAsync({
      name: data.name,
      slug: share?.slug,
      parameters: {
        ...(share?.parameters || {}),
        allowFilter: data.allowFilter ?? true,
        theme: data.theme === 'system' ? undefined : data.theme,
      },
    }).then(
      () => true,
      () => false,
    );

    if (saved) {
      touch('shares');
      onSave?.();
      onClose?.();
    }
  };

  // The form reads its values once, from the first answer after it was opened. A later refresh, as when
  // the connection is back, must not take the form away, with what was typed into it.
  const [loaded, setLoaded] = useState<string | null>(null);

  if (!isFetching && loaded !== shareId) {
    setLoaded(shareId);
  }

  if (loaded !== shareId) {
    return <Loading placement="absolute" />;
  }

  return (
    <Form
      onSubmit={handleSubmit}
      error={getErrorMessage(error)}
      defaultValues={{
        name: share?.name || '',
        allowFilter: share?.parameters?.allowFilter ?? true,
        theme: share?.parameters?.theme || 'system',
      }}
    >
      {({ watch, setValue }) => (
        <Column gap="6">
          <TextField
            label={t(labels.shareUrl)}
            value={getUrl(share?.slug || '')}
            isReadOnly
            allowCopy
          />
          <FormField label={t(labels.name)} name="name" rules={{ required: t(labels.required) }}>
            <TextField autoComplete="off" autoFocus />
          </FormField>
          <Row gap="6">
            <FormField label={t(labels.filters)} name="allowFilter">
              <Switch
                isSelected={watch('allowFilter')}
                onChange={value => setValue('allowFilter', value, { shouldDirty: true })}
              >
                {t(labels.filtersEnabled)}
              </Switch>
            </FormField>
            <FormField label={t(labels.theme)} name="theme">
              <ThemeModeSelector
                value={watch('theme')}
                includeSystem
                onChange={value => setValue('theme', value, { shouldDirty: true })}
              />
            </FormField>
          </Row>
          <Row justifyContent="flex-end" paddingTop="3" gap="3">
            {onClose && (
              <Button isDisabled={isPending} onPress={onClose}>
                {t(labels.cancel)}
              </Button>
            )}
            <FormSubmitButton variant="primary" isDisabled={isPending}>
              {t(labels.save)}
            </FormSubmitButton>
          </Row>
        </Column>
      )}
    </Form>
  );
}
