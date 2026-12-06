import { Button, type ButtonProps } from 'antd';
import { useQuery } from '@flutics/sdk';
import { seedDemo } from './backend';

/** Only ops-admin may run seed_demo, so only they are offered the button. */
export function useCanSeed(): boolean {
  return useQuery<{ admin: boolean }>('can_seed', {}).rows[0]?.admin === true;
}

export function SeedButton({ refetch, ...props }: { refetch: () => unknown } & Omit<ButtonProps, 'onClick' | 'children'>) {
  const can = useCanSeed();
  return can ? <Button {...props} onClick={() => seedDemo(refetch)}>Carregar dados de demonstração</Button> : null;
}
