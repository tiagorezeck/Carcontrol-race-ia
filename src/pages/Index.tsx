import { KanbanBoard } from '@/components/kanban/KanbanBoard';

const Index = () => {
  return (
    <div className="h-[calc(100vh-120px)] flex flex-col overflow-hidden">
      <KanbanBoard />
    </div>
  );
};

export default Index;