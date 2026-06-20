'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { FormSchema } from '@/types/form-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface FormRendererProps {
  schema: FormSchema;
  onSubmit?: (values: any) => void;
  formInstance?: any; // To allow external control
}

export function FormRenderer({ schema, onSubmit, formInstance }: FormRendererProps) {
  const internalForm = useForm({
    defaultValues: schema.fields.reduce((acc, field) => {
      acc[field.name] = field.defaultValue || '';
      return acc;
    }, {} as any),
  });

  const form = formInstance || internalForm;

  return (
    <form onSubmit={onSubmit ? form.handleSubmit(onSubmit) : undefined} className="space-y-4">
      {schema.fields.map((field) => (
        <div key={field.name} className="space-y-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          {field.type === 'textarea' ? (
            <textarea
              id={field.name}
              {...form.register(field.name, { required: field.required })}
              className="flex w-full rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10 px-4 py-3 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              placeholder={field.placeholder}
            />
          ) : (
            <Input
              id={field.name}
              {...form.register(field.name, { required: field.required })}
              type={field.type}
              placeholder={field.placeholder}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10 px-4 py-3 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          )}
          {form.formState.errors[field.name] && <span className="text-xs text-red-500">This field is required</span>}
        </div>
      ))}
      {!onSubmit && <Button type="submit">{schema.submitLabel || 'Submit'}</Button>}
    </form>
  );
}
