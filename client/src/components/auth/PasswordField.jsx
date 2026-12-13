import { useState } from 'react'

export function PasswordField({
  id,
  label = 'Password',
  value,
  onChange,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  required = true,
  hasError = false,
  errorMessage = '',
  errorId,
}) {
  const [visible, setVisible] = useState(false)

  return (
    <label htmlFor={id} className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        {label}
      </span>
      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required={required}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={hasError ? 'true' : undefined}
          aria-describedby={hasError && errorId ? errorId : undefined}
          className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant pr-10 focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
            hasError
              ? 'border-light-error dark:border-dark-error'
              : 'border-light-outline-variant dark:border-dark-outline-variant'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            {visible ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
      {hasError && errorMessage ? (
        <span
          id={errorId}
          role="alert"
          className="font-body text-body-sm text-light-error dark:text-dark-error"
        >
          {errorMessage}
        </span>
      ) : null}
    </label>
  )
}
