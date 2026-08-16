import { Construction } from 'lucide-react';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="flex flex-col items-center justify-center h-[70vh] text-center">
      <div className="p-4 bg-primary/10 rounded-2xl mb-4">
        <Construction className="w-10 h-10 text-primary" />
      </div>
      <h1 className="text-2xl font-black text-foreground mb-2">{title}</h1>
      <p className="text-muted-foreground max-w-md">{description}</p>
    </div>
  );
}
