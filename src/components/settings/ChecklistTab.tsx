import React from 'react';
import { ChecklistManagerModal } from '@/components/checklist/ChecklistManagerModal';

export function ChecklistTab() {
  return (
    <div className="space-y-6">
      <ChecklistManagerModal embedded={true} />
    </div>
  );
}

