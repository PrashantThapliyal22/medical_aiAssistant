import './Button.css';

export default function Button({
  children,
  variant = 'primary',   // primary | secondary | danger | ghost
  size    = 'md',        // sm | md | lg
  loading = false,
  disabled,
  className = '',
  ...props
}) {
  return (
    <button
      className={`btn btn--${variant} btn--${size} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="btn__spinner" /> : children}
    </button>
  );
}
