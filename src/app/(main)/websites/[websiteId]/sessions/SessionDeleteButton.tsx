'use client';
import { ConfirmationForm } from '@/components/common/ConfirmationForm';
import { useMessages } from '@/components/hooks';
import { useDeleteAction } from '@/components/hooks/queries/useDeleteAction';
import { Trash } from '@/components/icons';
import { DialogButton } from '@/components/input/DialogButton';
import { api } from '@/lib/api.rune';

// The hooks that show what a session is counted in have the name as a tag.
const invalidationTags = [
  'sessions:stats',
  'websites:stats',
  'websites:events',
  'websites:events:stats',
  'websites:revenue:chart',
  'websites:revenue:metrics',
  'realtime',
];

export function SessionDeleteButton({
  websiteId,
  sessionId,
  onSave,
}: {
  websiteId: string;
  sessionId: string;
  onSave?: () => void;
}) {
  const { t, labels, messages, getErrorMessage } = useMessages();
  const { mutateAsync, isPending, error, touch } = useDeleteAction(
    `/websites/${websiteId}/sessions/${sessionId}`,
  );

  const handleConfirm = async (close: () => void) => {
    await mutateAsync(null, {
      onSuccess: async () => {
        touch('sessions');
        touch('replays');
        touch('revenue-sessions');

        await api.invalidate({ tags: invalidationTags });

        onSave?.();
        close();
      },
    });
  };

  return (
    <DialogButton
      aria-label={t(labels.delete)}
      data-test="button-delete-session"
      icon={<Trash />}
      title={t(labels.confirm)}
      variant="quiet"
      width="400px"
    >
      {({ close }) => (
        <ConfirmationForm
          message={t(messages.confirmDelete, { target: t(labels.session) })}
          isLoading={isPending}
          error={getErrorMessage(error)}
          onConfirm={handleConfirm.bind(null, close)}
          onClose={close}
          buttonLabel={t(labels.delete)}
          buttonVariant="danger"
        />
      )}
    </DialogButton>
  );
}
