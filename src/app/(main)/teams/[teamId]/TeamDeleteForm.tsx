import { TypeConfirmationForm } from '@/components/common/TypeConfirmationForm';
import { useDeleteAction, useMessages } from '@/components/hooks';

const CONFIRM_VALUE = 'DELETE';

/**
 * It does not `touch` the team itself: where the team is shown, it would be asked for again, and `App`
 * redirects to `/` on the 404. `onSave` of the page that uses the form says when that is safe.
 */
export function TeamDeleteForm({
  teamId,
  onSave,
  onClose,
}: {
  teamId: string;
  onSave?: () => void;
  onClose?: () => void;
}) {
  const { labels, t, getErrorMessage } = useMessages();
  const { mutateAsync, error, isPending, touch } = useDeleteAction(`/teams/${teamId}`);

  const handleConfirm = async () => {
    await mutateAsync(null, {
      onSuccess: async () => {
        touch('teams');
        onSave?.();
        onClose?.();
      },
    });
  };

  return (
    <TypeConfirmationForm
      confirmationValue={CONFIRM_VALUE}
      onConfirm={handleConfirm}
      onClose={onClose}
      isLoading={isPending}
      error={getErrorMessage(error)}
      buttonLabel={t(labels.delete)}
      buttonVariant="danger"
    />
  );
}
