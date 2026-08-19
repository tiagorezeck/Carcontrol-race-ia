import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { CashFlowRecord } from '@/types/cashflow';

interface Props {
  record: CashFlowRecord;
  onClose: () => void;
  onDelete?: () => void;
}

export function EditTransactionModal({ record, onClose }: Props) {
  return (
    <CarlosLaunchModal
      isOpen={Boolean(record)}
      editingRecord={record}
      onClose={onClose}
    />
  );
}
