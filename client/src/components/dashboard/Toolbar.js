import React from 'react';
import { monthLabel } from '../../lib/format';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import ExportMenu from './ExportMenu';

export default function Toolbar({ filters, onChange, months, categories, onAdd, menuProps, exportCount, disabled }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });
  const filtered = filters.category !== 'all' || filters.query.trim() !== '';

  return (
    <div className="toolbar no-print">
      <div className="toolbar__filters">
        <label className="select">
          <span className="sr-only">Period</span>
          <select value={filters.month} onChange={set('month')} disabled={disabled}>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
            <option value="all">All time</option>
          </select>
          <Icon name="chevronDown" size={16} />
        </label>
        <label className="select">
          <span className="sr-only">Category</span>
          <select value={filters.category} onChange={set('category')} disabled={disabled}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </label>
        <label className="search">
          <Icon name="search" size={16} />
          <span className="sr-only">Search expenses</span>
          <input
            type="search"
            placeholder="Search"
            value={filters.query}
            onChange={set('query')}
            disabled={disabled}
          />
        </label>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => onChange({ ...filters, category: 'all', query: '' })}>
            Clear
          </Button>
        )}
      </div>
      <div className="toolbar__actions hide-mobile">
        <ExportMenu {...menuProps} count={exportCount} disabled={disabled} exportDisabled={exportCount === 0} />
        <Button variant="primary" icon="plus" onClick={onAdd} disabled={disabled}>
          Add expense
        </Button>
      </div>
    </div>
  );
}
