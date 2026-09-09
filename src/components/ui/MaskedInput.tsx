"use client";

import React, { useState } from 'react';
import { 
  maskPhone, validatePhone, 
  maskCPF, validateCPF, 
  maskCNPJ, validateCNPJ, 
  maskCpfCnpj, validateCpfCnpj,
  maskCEP, validateCEP, 
  maskDateBR, validateDateBR,
  maskTime, validateTime,
  maskPlate, validatePlate,
  normalizeEmail, validateEmail
} from '@/utils/dataStandardizationEngine';
import { AlertCircle } from 'lucide-react';

export type InputMaskType = 'telefone' | 'cpf' | 'cnpj' | 'cpfCnpj' | 'cep' | 'data' | 'hora' | 'placa' | 'email';

interface MaskedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  maskType: InputMaskType;
  value: string;
  onChangeValue: (value: string, isValid: boolean) => void;
  requiredField?: boolean;
  label?: string;
  error?: string;
  onValidationChange?: (isValid: boolean, errorMsg?: string) => void;
}

export const MaskedInput = React.forwardRef<HTMLInputElement, MaskedInputProps>(
  ({ maskType, value, onChangeValue, requiredField = false, label, error: externalError, className = '', onValidationChange, ...props }, ref) => {
    const [localError, setLocalError] = useState<string>('');
    const [touched, setTouched] = useState(false);

    const applyMask = (raw: string): string => {
      switch (maskType) {
        case 'telefone':
          return maskPhone(raw);
        case 'cpf':
          return maskCPF(raw);
        case 'cnpj':
          return maskCNPJ(raw);
        case 'cpfCnpj':
          return maskCpfCnpj(raw);
        case 'cep':
          return maskCEP(raw);
        case 'data':
          return maskDateBR(raw);
        case 'hora':
          return maskTime(raw);
        case 'placa':
          return maskPlate(raw);
        case 'email':
          return raw.replace(/\s/g, '').toLowerCase();
        default:
          return raw;
      }
    };

    const validate = (val: string): { valid: boolean; error?: string } => {
      switch (maskType) {
        case 'telefone':
          return validatePhone(val, requiredField);
        case 'cpf':
          return validateCPF(val, requiredField);
        case 'cnpj':
          return validateCNPJ(val, requiredField);
        case 'cpfCnpj':
          return validateCpfCnpj(val, requiredField);
        case 'cep':
          return validateCEP(val, requiredField);
        case 'data':
          return validateDateBR(val, requiredField);
        case 'hora':
          return validateTime(val, requiredField);
        case 'placa':
          return validatePlate(val, requiredField);
        case 'email':
          return validateEmail(val, requiredField);
        default:
          return { valid: true };
      }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputVal = e.target.value;
      const masked = applyMask(inputVal);
      const validation = validate(masked);
      
      if (touched) {
        setLocalError(validation.error || '');
      }

      onValidationChange?.(validation.valid, validation.error);
      onChangeValue(masked, validation.valid);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setTouched(true);
      const validation = validate(value);
      setLocalError(validation.error || '');
      onValidationChange?.(validation.valid, validation.error);
      props.onBlur?.(e);
    };

    const displayError = externalError || (touched ? localError : '');

    return (
      <div className="w-full space-y-1">
        {label && (
          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center justify-between">
            <span>{label} {requiredField && <strong className="text-rose-500">*</strong>}</span>
            {maskType === 'telefone' && <span className="text-[9px] font-normal text-muted-foreground/70">+55 (XX) XXXXX-XXXX</span>}
            {maskType === 'cpf' && <span className="text-[9px] font-normal text-muted-foreground/70">000.000.000-00</span>}
            {maskType === 'cnpj' && <span className="text-[9px] font-normal text-muted-foreground/70">00.000.000/0000-00</span>}
            {maskType === 'cep' && <span className="text-[9px] font-normal text-muted-foreground/70">00000-000</span>}
            {maskType === 'placa' && <span className="text-[9px] font-normal text-muted-foreground/70">Mercosul / Antiga</span>}
            {maskType === 'data' && <span className="text-[9px] font-normal text-muted-foreground/70">DD/MM/AAAA</span>}
          </label>
        )}
        <input
          ref={ref}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          className={`w-full px-3.5 py-2.5 bg-secondary/50 border rounded-xl text-xs font-mono text-foreground focus:ring-2 outline-none transition-all ${
            displayError 
              ? 'border-rose-500/80 focus:ring-rose-500/20 bg-rose-500/5' 
              : 'border-border focus:ring-primary/20'
          } ${className}`}
          {...props}
        />
        {displayError && (
          <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1 animate-in fade-in slide-in-from-top-1">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{displayError}</span>
          </p>
        )}
      </div>
    );
  }
);

MaskedInput.displayName = 'MaskedInput';
