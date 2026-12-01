import React from 'react';
import Icon from './Icon';

/**
 * variant: primary | secondary | ghost | danger
 * size: md (44px) | sm (36px visual; hit area stays 44px)
 */
const Button = React.forwardRef(function Button(
  { variant = 'secondary', size = 'md', icon, iconOnly = false, loading = false, className = '', children, type = 'button', ...rest },
  ref
) {
  const classes = ['btn', `btn--${variant}`, `btn--${size}`, iconOnly ? 'btn--icon' : '', loading ? 'is-loading' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button ref={ref} type={type} className={classes} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children != null && <span className={iconOnly ? 'sr-only' : 'btn__label'}>{children}</span>}
    </button>
  );
});

export default Button;
