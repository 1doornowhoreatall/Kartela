export type FieldType = 'text' | 'number' | 'textarea' | 'select' | 'date';

export interface FormFieldSchema {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { label: string; value: string | number }[];
  placeholder?: string;
  defaultValue?: any;
}

export interface FormSchema {
  fields: FormFieldSchema[];
  title?: string;
  submitLabel?: string;
}
