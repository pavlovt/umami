import {
  Button,
  Checkbox,
  Column,
  Form,
  FormField,
  FormSubmitButton,
  Grid,
  ListSeparator,
  Loading,
  Row,
  Switch,
  Text,
  TextField,
} from '@umami/react-zen';
import { useState } from 'react';
import { useConfig, useMessages, useResource, useUpdateAction } from '@/components/hooks';
import { ThemeModeSelector } from '@/components/input/ThemeModeSelector';
import { SHARE_NAV_ITEMS } from './constants';

export function ShareEditForm({
  shareId,
  websiteId,
  onSave,
  onClose,
}: {
  shareId?: string;
  websiteId?: string;
  onSave?: () => void;
  onClose?: () => void;
}) {
  const { t, labels, getErrorMessage } = useMessages();
  const { cloudMode } = useConfig();
  const isEditing = !!shareId;
  // Asked each time the form is opened, as the effect this was did: the form reads its values once.
  const { data: share, isFetching } = useResource(`/share/id/${shareId}`, null, {
    enabled: isEditing,
    staleTime: 0,
    tags: ['shares'],
  });
  const { mutateAsync, isPending, error, touch } = useUpdateAction(
    isEditing ? `/share/id/${shareId}` : `/websites/${websiteId}/shares`,
  );

  const getUrl = (slug: string) => {
    return `${cloudMode ? process.env.cloudUrl : window?.location.origin}${process.env.basePath || ''}/share/${slug}`;
  };

  const handleSubmit = async (data: any) => {
    const parameters: Record<string, boolean | string | undefined> = {};
    SHARE_NAV_ITEMS.forEach(section => {
      section.items.forEach(item => {
        parameters[item.id] = data[item.id] ?? false;
      });
    });
    parameters.allowFilter = data.allowFilter ?? true;
    parameters.theme = data.theme === 'system' ? undefined : data.theme;

    // A failure is in `error`, which the form shows.
    // Not in `onSuccess`: that is dropped when the dialog is closed while the write runs, and the
    // lists of shares have to hear of it all the same, as they did before the port.
    const saved = await mutateAsync(
      // `share?.`: React Compiler reads it in the render (finding U-16).
      isEditing
        ? { name: data.name, slug: share?.slug, parameters }
        : { name: data.name, parameters },
    ).then(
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

  const url = isEditing ? getUrl(share?.slug || '') : null;

  // Build default values from share parameters
  const defaultValues: Record<string, any> = {
    name: share?.name || '',
    allowFilter: share?.parameters?.allowFilter ?? true,
    theme: share?.parameters?.theme || 'system',
  };
  SHARE_NAV_ITEMS.forEach(section => {
    section.items.forEach(item => {
      const defaultSelected = item.id === 'overview' || item.id === 'events';
      defaultValues[item.id] = share?.parameters?.[item.id] ?? defaultSelected;
    });
  });

  // Get all item ids for validation
  const allItemIds = SHARE_NAV_ITEMS.flatMap(section => section.items.map(item => item.id));

  return (
    <Form onSubmit={handleSubmit} error={getErrorMessage(error)} defaultValues={defaultValues}>
      {({ watch, setValue }) => {
        const values = watch();
        const hasSelection = allItemIds.some(id => values[id]);

        return (
          <Column gap="6">
            {url && <TextField label={t(labels.shareUrl)} value={url} isReadOnly allowCopy />}
            <FormField label={t(labels.name)} name="name" rules={{ required: t(labels.required) }}>
              <TextField autoComplete="off" autoFocus={!isEditing} />
            </FormField>
            <Grid columns={{ base: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }} gap="3">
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
            </Grid>
            <ListSeparator />
            <Grid columns={{ base: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }} gap="3">
              {SHARE_NAV_ITEMS.map(section => (
                <Column key={section.section} gap="3">
                  <Text weight="bold">{t((labels as any)[section.section])}</Text>
                  <Column gap="1">
                    {section.items.map(item => (
                      <FormField key={item.id} name={item.id}>
                        <Checkbox>{t((labels as any)[item.label])}</Checkbox>
                      </FormField>
                    ))}
                  </Column>
                </Column>
              ))}
            </Grid>
            <Row justifyContent="flex-end" paddingTop="3" gap="3">
              {onClose && (
                <Button isDisabled={isPending} onPress={onClose}>
                  {t(labels.cancel)}
                </Button>
              )}
              <FormSubmitButton
                variant="primary"
                isDisabled={isPending || !hasSelection || !values.name}
              >
                {t(labels.save)}
              </FormSubmitButton>
            </Row>
          </Column>
        );
      }}
    </Form>
  );
}
