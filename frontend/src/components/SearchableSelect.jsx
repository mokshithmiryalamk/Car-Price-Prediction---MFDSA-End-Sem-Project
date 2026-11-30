import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export function SearchableSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Search...",
  disabled = false,
  error = "",
  formatOptionLabel = (v) => v,
  emptyMessage = "No matching options found.",
  helperText = "",
}) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const display = formatOptionLabel(opt).toLowerCase();
      return opt.toLowerCase().includes(q) || display.includes(q);
    });
  }, [options, query, formatOptionLabel]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, options]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const displayValue = open ? query : value ? formatOptionLabel(value) : "";

  const selectOption = (opt) => {
    onChange(opt);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (filtered.length > 0) {
        setHighlightIndex((prev) => (prev + 1) % filtered.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open && filtered.length > 0) {
        setHighlightIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === "Enter") {
      if (open && filtered.length > 0) {
        e.preventDefault();
        selectOption(filtered[highlightIndex] || filtered[0]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div className="field-group" ref={containerRef}>
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <div className={`combobox-wrap ${disabled ? "is-disabled" : ""} ${error ? "has-error" : ""}`}>
        <Search size={15} className="combobox-icon" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-err` : undefined}
          className="combobox-input"
          value={displayValue}
          placeholder={disabled ? "Select brand first..." : placeholder}
          disabled={disabled}
          onFocus={() => {
            if (!disabled) {
              setQuery("");
              setOpen(true);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {value && !disabled && (
          <button
            type="button"
            className="combobox-clear-btn"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange("");
              setQuery("");
              setOpen(false);
            }}
          >
            <X size={14} />
          </button>
        )}
        <button
          type="button"
          className="combobox-toggle-btn"
          aria-label={`Toggle ${label} options`}
          disabled={disabled}
          onClick={() => {
            if (!disabled) {
              setOpen((prev) => !prev);
            }
          }}
        >
          <ChevronDown size={16} />
        </button>

        {open && !disabled && (
          <ul id={listboxId} role="listbox" className="combobox-menu">
            {filtered.length === 0 ? (
              <li className="combobox-empty">{emptyMessage}</li>
            ) : (
              filtered.slice(0, 120).map((opt, idx) => {
                const isSelected = opt === value;
                const isHighlighted = idx === highlightIndex;
                return (
                  <li
                    key={opt}
                    role="option"
                    aria-selected={isSelected}
                    className={`combobox-option ${isSelected ? "is-selected" : ""} ${
                      isHighlighted ? "is-highlighted" : ""
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectOption(opt);
                    }}
                  >
                    <span>{formatOptionLabel(opt)}</span>
                    {formatOptionLabel(opt) !== opt && (
                      <span className="combobox-raw mono">{opt}</span>
                    )}
                  </li>
                );
              })
            )}
            {filtered.length > 120 && (
              <li className="combobox-empty">
                Showing first 120 of {filtered.length} matches. Refine search to narrow results.
              </li>
            )}
          </ul>
        )}
      </div>
      {helperText && !error && <span className="field-hint">{helperText}</span>}
      {error && (
        <span id={`${inputId}-err`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
