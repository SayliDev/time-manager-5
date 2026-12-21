import { Layers3Diagonal } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  TextArea,
  TextField,
} from '@heroui/react';
import { sileo } from 'sileo';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fullName } from '@/features/users/lib/names';
import type { Team } from '@/features/teams/types';
import { useUsers } from '@/features/users/hooks/useUsers';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { fetchDepartments, type CreateTeamInput } from '@/features/teams/api/teamsApi';
import { ApiError } from '@/shared/api/client';

interface TeamFormModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  team?: Team | null;
  onCreate?: (team: CreateTeamInput) => Promise<void>;
  onUpdate?: (teamId: string, team: CreateTeamInput) => Promise<void>;
}

const FORM_ID = 'team-form';
export function TeamFormModal({
  isOpen,
  onOpenChange,
  team,
  onCreate,
  onUpdate,
}: TeamFormModalProps) {
  const isEdit = Boolean(team);
  const [nameError, setNameError] = useState('');
  const { data: users = [] } = useUsers();
  const { data: currentUser } = useCurrentUser();
  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  });
  const managers = users.filter(
    (user) =>
      user.role === 'manager' &&
      (currentUser?.role !== 'manager' || user.id === currentUser.id),
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = String(formData.get('name') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim();
    const selectedManagerIds = formData.getAll('managers').map(String);
    const departmentId = String(formData.get('departmentId') ?? '');
    const memberIds = formData.getAll('members').map(String);
    setNameError('');
    const managerId =
      currentUser?.role === 'manager' && currentUser.id
        ? currentUser.id
        : (selectedManagerIds[0] ?? '');
    const managerIds = selectedManagerIds.filter((id) => id !== managerId);
    try {
      if (selectedManagerIds.length === 0) {
        throw new Error('Choisissez au moins un manager.');
      }
      if (
        currentUser?.role === 'manager' &&
        currentUser.id &&
        !selectedManagerIds.includes(currentUser.id)
      ) {
        throw new Error('Vous devez faire partie des managers.');
      }
      const input = {
        name,
        description,
        managerId,
        managerIds,
        memberIds,
        departmentId,
      };
      if (isEdit && team) await onUpdate?.(team.id, input);
      else await onCreate?.(input);
      sileo.success({
        title: isEdit ? 'Équipe mise à jour' : 'Équipe créée',
        description: `« ${name} » a été enregistrée.`,
      });
      onOpenChange(false);
    } catch (error) {
      const duplicateName = error instanceof ApiError && error.status === 409;
      const message =
        error instanceof ApiError
          ? error.detail
          : error instanceof Error
            ? error.message
            : 'Une erreur est survenue.';
      if (duplicateName) setNameError(message);
      sileo.error({
        title: duplicateName ? 'Nom d’équipe déjà utilisé' : 'Création impossible',
        description: duplicateName
          ? 'Choisissez un autre nom pour cette équipe.'
          : message,
      });
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} variant='blur' onOpenChange={onOpenChange}>
      <Modal.Container scroll='inside'>
        <Modal.Dialog className='sm:max-w-[560px]'>
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Icon className='bg-accent-soft text-accent-soft-foreground'>
              <Layers3Diagonal className='size-5' />
            </Modal.Icon>
            <Modal.Heading>
              {isEdit ? `Modifier « ${team?.name} »` : 'Créer une équipe'}
            </Modal.Heading>
            <p className='text-sm text-muted'>
              Définissez le nom, les managers et les membres de l’équipe.
            </p>
          </Modal.Header>

          <Modal.Body>
            <Form
              className='flex flex-col gap-4'
              id={FORM_ID}
              onSubmit={handleSubmit}
            >
              <TextField
                isRequired
                defaultValue={team?.name}
                name='name'
                variant='secondary'
              >
                <Label>Nom de l’équipe</Label>
                <Input
                  placeholder='Ex. Service client'
                  onChange={() => setNameError('')}
                />
                <FieldError />
                {nameError ? (
                  <p className='text-sm text-danger' role='alert'>
                    {nameError}
                  </p>
                ) : null}
              </TextField>

              <TextField
                defaultValue={team?.description}
                name='description'
                variant='secondary'
              >
                <Label>Description</Label>
                <TextArea
                  className='min-h-20'
                  placeholder='Rôle et périmètre de l’équipe…'
                />
              </TextField>

              {currentUser?.role === 'manager' ? (
                <div className='flex flex-col gap-2'>
                  <Label>Manager</Label>
                  <p className='rounded-lg border border-separator p-3 text-sm'>
                    {fullName(currentUser)}
                  </p>
                  <input
                    name='managers'
                    type='hidden'
                    value={currentUser.id}
                  />
                </div>
              ) : (
                <CheckboxGroup
                  defaultValue={team?.managerIds ?? []}
                  name='managers'
                >
                  <Label>Managers</Label>
                  <Description>
                    Une équipe peut avoir plusieurs managers.
                  </Description>
                  <div className='grid max-h-48 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-separator p-3 sm:grid-cols-2'>
                    {managers.map((manager) => (
                      <Checkbox key={manager.id} value={manager.id}>
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          {fullName(manager)}
                        </Checkbox.Content>
                      </Checkbox>
                    ))}
                  </div>
                </CheckboxGroup>
              )}

              <Select
                isRequired
                defaultValue={departments[0]?.id}
                fullWidth
                name='departmentId'
                placeholder='Choisir un département'
                variant='secondary'
              >
                <Label>Département</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {departments.map((department) => (
                      <ListBox.Item
                        id={department.id}
                        key={department.id}
                        textValue={department.name}
                      >
                        {department.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <CheckboxGroup
                defaultValue={team?.memberIds.filter(
                  (memberId) => memberId !== team.managerId,
                ) ?? []}
                name='members'
              >
                <Label>Membres</Label>
                <Description>
                  Sélectionnez les collaborateurs de cette équipe.
                </Description>
                <div className='grid max-h-48 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-separator p-3 sm:grid-cols-2'>
                  {users
                    .filter(
                      (user) =>
                        currentUser?.role !== 'manager' ||
                        user.id !== (team?.managerId ?? currentUser.id),
                    )
                    .map((u) => (
                      <Checkbox key={u.id} value={u.id}>
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          {fullName(u)}
                        </Checkbox.Content>
                      </Checkbox>
                    ))}
                </div>
              </CheckboxGroup>
            </Form>
          </Modal.Body>

          <Modal.Footer>
            <Button slot='close' variant='tertiary'>
              Annuler
            </Button>
            <Button form={FORM_ID} type='submit'>
              {isEdit ? 'Enregistrer' : 'Créer l’équipe'}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
