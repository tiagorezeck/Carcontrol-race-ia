import { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';

export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'tel' | 'select' | 'searchable-select' | 'textarea' | 'checkbox' | 'date' | 'time';
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string; sublabel?: string; badge?: string }[];
  suggestions?: string[];
  allowCustom?: boolean;
  customBadgeText?: string;
  defaultValue?: string | number | boolean;
  showIf?: (values: Record<string, unknown>) => boolean;
}

interface CadastroModalProps {
  title: string;
  fields: Field[];
  initialValues?: Record<string, unknown>;
  onSave: (values: Record<string, unknown>) => void;
  onClose: () => void;
  onChange?: (values: Record<string, unknown>) => void;
}

export function CadastroModal({ title, fields, initialValues, onSave, onClose, onChange }: CadastroModalProps) {
  const [values, setValues] = useState<Record<string, unknown>>({});

  useEffect(() => {
    const defaults: Record<string, unknown> = {};
    fields.forEach(f => {
      defaults[f.key] = initialValues?.[f.key] ?? f.defaultValue ?? (f.type === 'checkbox' ? false : f.type === 'number' ? '' : '');
    });
    setValues(defaults);
  }, [fields, initialValues]);

  const handleChange = (key: string, value: unknown) => {
    const newValues = { ...values, [key]: value };
    setValues(newValues);
    if (onChange) onChange(newValues);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const processed = { ...values };
    fields.forEach(f => {
      if (f.type === 'number' && processed[f.key] !== '') {
        processed[f.key] = Number(processed[f.key]);
      }
    });
    onSave(processed);
  };

  const isEditing = !!initialValues;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-[2.5rem] shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-8 border-b border-border sticky top-0 bg-card rounded-t-[2.5rem] z-10">
          <h2 className="text-xl font-black text-foreground">{isEditing ? 'Editar' : 'Novo'} {title}</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-secondary text-muted-foreground transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {fields.map(field => {
            if (field.showIf && !field.showIf(values)) return null;

            return (
              <div key={field.key} className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  {field.label} {field.required && <span className="text-destructive">*</span>}
                </label>

                {field.type === 'textarea' ? (
                  <textarea
                    value={String(values[field.key] || '')}
                    onChange={e => handleChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    rows={3}
                    className="w-full px-4 py-3 bg-secondary/50 text-foreground rounded-2xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                  />
                ) : field.type === 'select' || field.type === 'searchable-select' ? (
                  <SearchableCombobox
                    options={field.options || []}
                    value={String(values[field.key] ?? '')}
                    onChange={val => handleChange(field.key, val)}
                    placeholder={field.placeholder || 'Digitar para buscar...'}
                    allowCustom={field.allowCustom ?? true}
                    customBadgeText={field.customBadgeText || 'Personalizado / Novo'}
                  />
                ) : field.type === 'checkbox' ? (
                  <label className="flex items-center gap-3 cursor-pointer p-4 bg-secondary/30 rounded-2xl border border-border/50">
                    <input
                      type="checkbox"
                      checked={!!values[field.key]}
                      onChange={e => handleChange(field.key, e.target.checked)}
                      className="w-5 h-5 rounded-lg border-border accent-primary"
                    />
                    <span className="text-sm font-bold text-foreground">{field.placeholder || 'Ativar'}</span>
                  </label>
                ) : (
                  <input
                    type={field.type || 'text'}
                    list={field.suggestions ? `list-${field.key}` : undefined}
                    value={String(values[field.key] ?? '')}
                    onChange={e => handleChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    step={field.type === 'number' ? '0.01' : undefined}
                    className="w-full px-4 py-3 bg-secondary/50 text-foreground rounded-2xl border border-border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                )}
              </div>
            );
          })}

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-4 bg-secondary text-muted-foreground rounded-2xl font-black text-xs uppercase tracking-widest hover:text-foreground">
              Cancelar
            </button>
            <button type="submit" className="flex-[2] flex items-center justify-center gap-2 px-4 py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
              <Save className="w-5 h-5" /> {isEditing ? 'Salvar Alterações' : 'Confirmar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}