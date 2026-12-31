import {
  Button,
  Checkbox,
  Column,
  Form,
  FormField,
  FormSubmitButton,
  Row,
  TextField,
} from '@umami/react-zen';
import { useMessages, useUpdateAction } from '@/components/hooks';
import { ThemeModeSelector } from '@/components/input/ThemeModeSelector';

export function BoardShareCreateForm({
  boardId,
  onSave,
  onCancel,
}: {
  boardId: string;
  onSave?: () => void;
  onCancel?: () => void;
}) {
  const { t, labels, getErrorMessage } = useMessages();
  const { mutateAsync, isPending, error, touch } = useUpdateAction(`/boards/${boardId}/shares`);

  const handleSubmit = async (data: { name: string; allowFilter?: boolean; theme?: string }) => {
    // A failure is in `error`, which the form shows.
    // Not in `onSuccess`: that is dropped when the dialog is closed while the write runs, and the
    // lists of shares have to hear of it all the same, as they did before the port.
    const saved = await mutateAsync({
      name: data.name,
      parameters: {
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
    }
  };

  return (
    <Form
      onSubmit={handleSubmit}
      error={getErrorMessage(error)}
      defaultValues={{ name: '', allowFilter: true, theme: 'system' }}
    >
      {({ watch, setValue }) => (
        <Column gap="4">
          <FormField label={t(labels.name)} name="name" rules={{ required: t(labels.required) }}>
            <TextField autoComplete="off" autoFocus />
          </FormField>
          <FormField name="allowFilter">
            <Checkbox>{t(labels.filters)}</Checkbox>
          </FormField>
          <FormField label={t(labels.theme)} name="theme">
            <ThemeModeSelector
              value={watch('theme')}
              includeSystem
              onChange={value => setValue('theme', value, { shouldDirty: true })}
            />
          </FormField>
          <Row justifyContent="flex-end" gap="3">
            {onCancel && (
              <Button isDisabled={isPending} onPress={onCancel}>
                {t(labels.cancel)}
              </Button>
            )}
            <FormSubmitButton variant="primary" isDisabled={isPending}>
              {t(labels.add)}
            </FormSubmitButton>
          </Row>
        </Column>
      )}
    </Form>
  );
}
