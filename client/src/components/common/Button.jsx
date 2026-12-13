const VARIANT_CLASSES = {
  primary:
    'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover border border-transparent',
  secondary:
    'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container',
  danger:
    'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error hover:opacity-90 border border-transparent',
  ghost:
    'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container border border-transparent',
  icon:
    'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline',
}

const SIZE_CLASSES = {
  sm: 'px-gutter-sm py-gutter-xs text-label-sm gap-gutter-xs',
  md: 'px-gutter-md py-gutter-sm text-label-md gap-gutter-sm',
  lg: 'px-gutter-lg py-gutter-sm text-label-lg gap-gutter-sm',
}

const ICON_SIZE_CLASSES = {
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-10 h-10',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  type = 'button',
  fullWidth = false,
  disabled = false,
  className = '',
  ...props
}) {
  const isIconOnly = variant === 'icon'
  const sizeClass = isIconOnly ? ICON_SIZE_CLASSES[size] || ICON_SIZE_CLASSES.md : SIZE_CLASSES[size] || SIZE_CLASSES.md
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center rounded font-label transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
        fullWidth ? 'w-full' : ''
      } ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {icon && iconPosition === 'left' ? (
        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
      {icon && iconPosition === 'right' ? (
        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
    </button>
  )
}
