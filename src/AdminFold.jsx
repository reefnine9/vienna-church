import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

// UI-only wrapper. The bulletin data and save actions stay in Admin.jsx.
export default function AdminFold({ id, title, description, open, onToggle, children }) {
  const panelId = 'admin-fold-body-' + id;
  return <section className="admin-panel admin-fold">
    <button type="button" className="admin-fold-toggle" aria-expanded={open}
      aria-controls={panelId} onClick={() => onToggle(id)}>
      <span className="admin-fold-title">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      {open ? <ChevronUp size={19} aria-hidden="true"/> : <ChevronDown size={19} aria-hidden="true"/>}
    </button>
    <div id={panelId} className="admin-fold-body" hidden={!open}>
      {children}
    </div>
  </section>;
}
