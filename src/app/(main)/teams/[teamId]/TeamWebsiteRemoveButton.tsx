import { Icon, LoadingButton, Text } from '@umami/react-zen';
import { useDeleteAction, useMessages } from '@/components/hooks';
import { X } from '@/components/icons';

export function TeamWebsiteRemoveButton({ teamId, websiteId, onSave }) {
  const { t, labels } = useMessages();
  const { mutateAsync } = useDeleteAction(`/teams/${teamId}/websites/${websiteId}`);

  const handleRemoveTeamMember = async () => {
    await mutateAsync(null, {
      onSuccess: () => {
        onSave();
      },
    });
  };

  return (
    <LoadingButton variant="quiet" onClick={() => handleRemoveTeamMember()}>
      <Icon>
        <X />
      </Icon>
      <Text>{t(labels.remove)}</Text>
    </LoadingButton>
  );
}
