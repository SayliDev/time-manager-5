import { Eye, EyeSlash } from '@gravity-ui/icons';
import { InputGroup, type InputGroupInputProps } from '@heroui/react';
import { useState } from 'react';

type PasswordInputProps = Omit<InputGroupInputProps, 'type'>;

export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <InputGroup fullWidth>
      <InputGroup.Input {...props} type={visible ? 'text' : 'password'} />
      <InputGroup.Suffix className='border-0 px-1.5'>
        <button
          aria-label={
            visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
          }
          aria-pressed={visible}
          className='flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50'
          disabled={props.disabled}
          type='button'
          onClick={(event) => {
            event.stopPropagation();
            setVisible((prev) => !prev);
          }}
        >
          {visible ? (
            <EyeSlash aria-hidden className='size-4' />
          ) : (
            <Eye aria-hidden className='size-4' />
          )}
        </button>
      </InputGroup.Suffix>
    </InputGroup>
  );
}
