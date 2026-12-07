import React from 'react';

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  className = '',
  ...rest
}) => {
  return (
    <label
      data-component-id="input-field-text"
      data-component-type="input-field"
      data-component-variant="text"
      className="flex flex-col gap-2"
    >
      <span className="font-label text-label-md text-on-surface-subtle">{label}</span>
      <input
        className={`w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none ${className}`}
        {...rest}
      />
    </label>
  );
};
