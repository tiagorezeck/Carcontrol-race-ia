import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import type { TipoMovimentacao } from '@/types/mecanicaflow';

interface Props {
  onClose: () => void;
  defaultTipo?: TipoMovimentacao;
}

export function NewMovimentacaoModal({ onClose, defaultTipo = 'entrada' }: Props) {
  const mappedType: 'entrada' | 'saida' | 'transferencia' = 
    defaultTipo === 'saida' ? 'saida' : defaultTipo === 'transferencia' ? 'transferencia' : 'entrada';

  return (
    <CarlosLaunchModal
      isOpen={true}
      initialStep="review"
      defaultType={mappedType}
      initialType={mappedType}
      onClose={onClose}
    />
  );
}
