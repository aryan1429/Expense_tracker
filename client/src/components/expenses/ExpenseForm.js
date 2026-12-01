import React, { useEffect, useState } from 'react';
import { CATEGORY_NAMES, categoryColor } from '../../lib/categories';
import { formatDate, fromDateInput, toDateInput } from '../../lib/format';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import Modal from '../ui/Modal';

const empty = () => ({ description: '', amount: '', category: CATEGORY_NAMES[0], customCategory: '', date: toDateInput(new Date()) });

function initial(expense) {
  if (!expense) return empty();
  const preset = CATEGORY_NAMES.includes(expense.category);
  return {
    description: expense.description,
    amount: Number(expense.amount).toFixed(2),
    category: preset ? expense.category : '__custom',
    customCategory: preset ? '' : expense.category,
    date: toDateInput(expense.createdAt),
  };
}

/**
 * Add / edit dialog. In account mode the API stamps the date itself, so the
 * date field is guest-only; edits in account mode are saved as a replacement.
 */
export default function ExpenseForm({ open, expense, mode, onClose, onSubmit }) {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const editing = Boolean(expense);

  useEffect(() => {
    if (open) {
      setForm(initial(expense));
      setErrors({});
      setServerError('');
      setBusy(false);
    }
  }, [open, expense]);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  // "42.5" -> "42.50" once the field is left, matching how amounts read everywhere else.
  const formatAmount = () => {
    const n = Number(form.amount);
    if (form.amount !== '' && Number.isFinite(n) && n > 0) setForm((f) => ({ ...f, amount: n.toFixed(2) }));
  };

  const validate = () => {
    const er = {};
    if (!form.description.trim()) er.description = 'Describe the expense.';
    const amt = Number(form.amount);
    if (!form.amount || !Number.isFinite(amt) || amt <= 0) er.amount = 'Enter an amount greater than 0.';
    else if (amt > 1e9) er.amount = 'That amount looks too large.';
    const cat = form.category === '__custom' ? form.customCategory.trim() : form.category;
    if (!cat) er.customCategory = 'Name the category.';
    if (mode === 'guest' && !form.date) er.date = 'Pick a date.';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setServerError('');
    const category = form.category === '__custom' ? form.customCategory.trim() : form.category;
    const payload = {
      description: form.description.trim(),
      amount: Math.round(Number(form.amount) * 100) / 100,
      category,
      ...(mode === 'guest' ? { createdAt: fromDateInput(form.date) } : {}),
    };
    const res = await onSubmit(payload);
    if (!res.ok) {
      setServerError(res.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      dismissible={!busy}
      title={editing ? 'Edit expense' : 'Add expense'}
      description={mode === 'guest' ? 'Saved in this browser (guest mode).' : 'Saved to your account.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="expense-form" loading={busy} icon={editing ? 'check' : 'plus'}>
            {editing ? 'Save changes' : 'Add expense'}
          </Button>
        </>
      }
    >
      <form id="expense-form" className="stack-4" onSubmit={submit} noValidate>
        {serverError && (
          <div className="notice notice--danger" role="alert">
            <Icon name="alert" />
            <div className="notice__text">{serverError}</div>
          </div>
        )}
        <div className="field">
          <label className="field__label" htmlFor="f-description">
            Description
          </label>
          <input
            id="f-description"
            name="description"
            className="input"
            data-autofocus
            autoComplete="off"
            maxLength={120}
            value={form.description}
            onChange={change}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'e-description' : undefined}
            placeholder="e.g. Groceries"
          />
          {errors.description && (
            <p id="e-description" className="field__error">
              {errors.description}
            </p>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="f-amount">
              Amount (USD)
            </label>
            <div className="input-affix">
              <span className="input-affix__pre mono" aria-hidden="true">
                $
              </span>
              <input
                id="f-amount"
                name="amount"
                className="input mono"
                inputMode="decimal"
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={change}
                onBlur={formatAmount}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'e-amount' : undefined}
                placeholder="0.00"
              />
            </div>
            {errors.amount && (
              <p id="e-amount" className="field__error">
                {errors.amount}
              </p>
            )}
          </div>

          {mode === 'guest' ? (
            <div className="field">
              <label className="field__label" htmlFor="f-date">
                Date
              </label>
              <input
                id="f-date"
                name="date"
                type="date"
                className="input mono"
                value={form.date}
                max={toDateInput(new Date())}
                onChange={change}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? undefined : 'h-date'}
              />
              {errors.date ? (
                <p className="field__error">{errors.date}</p>
              ) : (
                // The native picker follows the OS locale; echo the app's own date style.
                <p id="h-date" className="field__hint">
                  {form.date ? formatDate(fromDateInput(form.date), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                </p>
              )}
            </div>
          ) : (
            <div className="field">
              <span className="field__label">Date</span>
              <p className="field__static">Set by the server when saved</p>
            </div>
          )}
        </div>

        <fieldset className="field">
          <legend className="field__label">Category</legend>
          <div className="chips">
            {[...CATEGORY_NAMES, '__custom'].map((c) => (
              <label key={c} className={`chip ${form.category === c ? 'is-active' : ''}`}>
                <input type="radio" name="category" value={c} checked={form.category === c} onChange={change} />
                {form.category === c ? (
                  <Icon name="check" size={14} className="chip__check" />
                ) : (
                  c !== '__custom' && <span className="dot" style={{ background: categoryColor(c) }} aria-hidden="true" />
                )}
                <span>{c === '__custom' ? 'Custom…' : c}</span>
              </label>
            ))}
          </div>
          {form.category === '__custom' && (
            <input
              name="customCategory"
              className="input"
              aria-label="Custom category name"
              maxLength={40}
              value={form.customCategory}
              onChange={change}
              placeholder="Category name"
              aria-invalid={Boolean(errors.customCategory)}
            />
          )}
          {errors.customCategory && <p className="field__error">{errors.customCategory}</p>}
        </fieldset>

        {editing && mode === 'account' && (
          <p className="field__hint">
            The API has no update endpoint, so saving stores a corrected entry (dated now) and removes the original.
          </p>
        )}
      </form>
    </Modal>
  );
}
