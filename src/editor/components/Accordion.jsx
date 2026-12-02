import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export function Accordion({ title, defaultOpen = false, badge, children }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="accordion">
      <button
        type="button"
        className="accordion-header"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="accordion-title-group">
          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span>{title}</span>
        </span>
        {badge !== undefined && badge !== null && (
          <span className="accordion-badge">{badge}</span>
        )}
      </button>
      {isOpen && <div className="accordion-body">{children}</div>}
    </section>
  );
}
