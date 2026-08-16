import React, { useState, useRef, useEffect, useId } from 'react';
import { Search, ChevronDown, Check, X, Plus, Sparkles } from 'lucide-react';

export interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeColor?: string;
  icon?: React.ReactNode;
  data?: Record<string, unknown>;
}

interface SearchableComboboxProps {
  id?: string;
  value?: string;
  onChange: (value: string, selectedOption?: ComboboxOption) => void;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowCustom?: boolean;
  customBadgeText?: string;
  customSubtext?: string;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  onQuickAdd?: (text: string) => void;
  quickAddLabel?: string;
}

export function SearchableCombobox({
  id,
  value = '',
  onChange,
  options,
  placeholder = 'Escreva para buscar ou cadastrar...',
  searchPlaceholder = 'Digite para pesquisar...',
  emptyText = 'Nenhum resultado encontrado',
  allowCustom = true,
  customBadgeText = 'Novo',
  customSubtext = 'Não cadastrado no banco',
  icon,
  className = '',
  disabled = false,
  required = false,
  autoFocus = false,
  onQuickAdd,
  quickAddLabel
}: SearchableComboboxProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const isFocusedRef = useRef(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Encontra a opção selecionada correspondente ao value
  const selectedOption = options.find(
    opt => opt.value === value || opt.label.toLowerCase() === (value || '').toLowerCase()
  );

  // Sincroniza o termo de busca com o valor selecionado apenas se o usuário NÃO estiver digitando no input
  useEffect(() => {
    if (!isFocusedRef.current) {
      if (selectedOption) {
        setSearchTerm(selectedOption.label);
      } else {
        setSearchTerm(value || '');
      }
    }
  }, [value, selectedOption]);

  // Filtragem inteligente de opções
  const filteredOptions = options.filter(opt => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      opt.label.toLowerCase().includes(term) ||
      (opt.sublabel && opt.sublabel.toLowerCase().includes(term)) ||
      opt.value.toLowerCase().includes(term)
    );
  });

  const isCustom = !selectedOption && Boolean(searchTerm.trim()) && allowCustom;

  // Fechar ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
        isFocusedRef.current = false;
        if (selectedOption) {
          setSearchTerm(selectedOption.label);
        } else if (allowCustom) {
          onChange(searchTerm);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedOption, allowCustom, searchTerm, onChange]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchTerm(val);
    setIsOpen(true);
    setHighlightedIndex(0);

    const match = options.find(
      o => o.label.toLowerCase() === val.toLowerCase() || o.value.toLowerCase() === val.toLowerCase()
    );

    if (match) {
      onChange(match.value, match);
    } else if (allowCustom) {
      onChange(val);
    } else if (!val.trim()) {
      onChange('');
    }
  };

  const handleSelectOption = (opt: ComboboxOption) => {
    setSearchTerm(opt.label);
    onChange(opt.value, opt);
    setIsOpen(false);
    setIsFocused(false);
    isFocusedRef.current = false;
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchTerm('');
    onChange('');
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        e.preventDefault();
        handleSelectOption(filteredOptions[highlightedIndex]);
      } else if (allowCustom && searchTerm.trim()) {
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div 
        className={`relative flex items-center bg-secondary/60 text-foreground rounded-2xl border transition-all ${
          isOpen 
            ? 'border-primary ring-2 ring-primary/20 bg-card' 
            : 'border-border hover:border-primary/40'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="pl-3.5 pr-1 flex items-center justify-center text-muted-foreground pointer-events-none">
          {icon || <Search className="w-4 h-4 text-muted-foreground/70" />}
        </div>

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={(e) => {
            setIsFocused(true);
            isFocusedRef.current = true;
            if (!disabled) {
              setIsOpen(true);
              e.target.select();
            }
          }}
          onBlur={() => {
            setIsFocused(false);
            isFocusedRef.current = false;
            if (!allowCustom) {
              if (selectedOption) {
                setSearchTerm(selectedOption.label);
              } else if (!searchTerm.trim()) {
                setSearchTerm('');
              }
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          autoFocus={autoFocus}
          autoComplete="off"
          className="w-full py-3 pl-2 pr-12 bg-transparent text-sm font-bold text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />

        <div className="absolute right-2 flex items-center gap-1">
          {searchTerm && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-muted-foreground hover:text-foreground rounded-lg transition-colors"
              title="Limpar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!disabled) setIsOpen(prev => !prev);
            }}
            tabIndex={-1}
            className="p-1 text-muted-foreground hover:text-foreground rounded-lg transition-transform duration-200"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180 text-primary' : ''}`} />
          </button>
        </div>
      </div>

      {/* Popover / Dropdown com os resultados pesquisáveis */}
      {isOpen && !disabled && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-card border border-border rounded-2xl shadow-2xl max-h-64 overflow-y-auto p-1.5 animate-in fade-in slide-in-from-top-1 duration-150 scrollbar-thin">
          {filteredOptions.length > 0 ? (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-black text-muted-foreground uppercase tracking-wider flex justify-between items-center border-b border-border/50 pb-1 mb-1">
                <span>Resultados do Sistema ({filteredOptions.length})</span>
                <span className="text-[9px] font-medium lowercase">clique para selecionar</span>
              </div>
              {filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value || opt.label === searchTerm;
                const isHighlighted = idx === highlightedIndex;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectOption(opt)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                      isSelected 
                        ? 'bg-primary/10 border border-primary/30 text-primary font-black' 
                        : isHighlighted 
                        ? 'bg-secondary text-foreground' 
                        : 'hover:bg-secondary/70 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {opt.icon || (
                        <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
                          {opt.label.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">{opt.label}</p>
                        {opt.sublabel && (
                          <p className="text-[10px] text-muted-foreground truncate">{opt.sublabel}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${opt.badgeColor || 'bg-secondary text-muted-foreground'}`}>
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-3 text-center space-y-2">
              <p className="text-xs text-muted-foreground font-medium">{emptyText}</p>
              {allowCustom && searchTerm.trim() && (
                <div 
                  onClick={() => setIsOpen(false)}
                  className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-left cursor-pointer hover:bg-amber-500/20 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-500 text-xs font-black">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Usar "{searchTerm.trim()}"</span>
                    </div>
                    {onQuickAdd && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsOpen(false);
                          onQuickAdd(searchTerm.trim());
                        }}
                        className="px-2 py-1 rounded-lg bg-amber-500 text-white font-bold text-[10px] hover:bg-amber-600 transition-colors shadow-sm"
                      >
                        {quickAddLabel || '+ Cadastrar WhatsApp'}
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-amber-500/80 mt-0.5">
                    {customSubtext} • Salva automaticamente ao confirmar o lançamento
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Banner explicativo se o usuário digitou um nome novo */}
          {isCustom && filteredOptions.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-border/50 px-2 py-1.5 flex items-center justify-between text-[10px] bg-amber-500/5 rounded-lg text-amber-500 font-bold">
              <span>Digitando novo: "{searchTerm.trim()}"</span>
              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-500/20">{customBadgeText}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
