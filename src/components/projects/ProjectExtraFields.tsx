'use client';

// Team, tools and optional fields: shared by the New Project and Edit
// Project dialogs so both look and behave the same.

import React, { useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { COMMON_TOOLS, PROJECT_EXTRA_FIELDS, TOOL_PRESETS } from '@/constants/projectConfig';
import { useProjectPeople, type ProjectPersonOption } from '@/constants/projectPeople';

const fieldClass =
  'w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-surface focus:border-[#5851d8] focus:ring-2 focus:ring-[#5851d8]/15 outline-none transition-all';

export interface ProjectExtraFieldsValue {
  teamEmails: string[];
  tools: string[];
  extraFields: Record<string, string>;
}

interface Props {
  value: ProjectExtraFieldsValue;
  onChange: (next: ProjectExtraFieldsValue) => void;
  /** The lead is shown separately, so they are left out of the team picker. */
  leadEmail: string;
  idPrefix: string;
}

export function ProjectExtraFields({ value, onChange, leadEmail, idPrefix }: Props) {
  const [customTool, setCustomTool] = useState('');
  const [showAllTools, setShowAllTools] = useState(false);
  const set = (patch: Partial<ProjectExtraFieldsValue>) => onChange({ ...value, ...patch });

  // ── Team ──
  const people = useProjectPeople();
  const team: ProjectPersonOption[] = value.teamEmails
    .filter((e) => e.toLowerCase() !== leadEmail.toLowerCase())
    .map((e) => people.find((p) => p.email.toLowerCase() === e.toLowerCase()))
    .filter((p): p is ProjectPersonOption => Boolean(p));
  const addable = people.filter(
    (p) => p.email.toLowerCase() !== leadEmail.toLowerCase() && !team.some((t) => t.email === p.email)
  );

  // ── Tools ──
  const hasTool = (t: string) => value.tools.some((x) => x.toLowerCase() === t.toLowerCase());
  const toggleTool = (t: string) =>
    set({ tools: hasTool(t) ? value.tools.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...value.tools, t] });
  const addCustomTool = () => {
    const t = customTool.trim();
    if (t && !hasTool(t)) set({ tools: [...value.tools, t] });
    setCustomTool('');
  };
  const isPreset = (t: string) => TOOL_PRESETS.some((p) => p.toLowerCase() === t.toLowerCase());
  const otherTools = value.tools.filter((t) => !isPreset(t));
  // The common tools, plus any other preset already picked; "Show all tools" reveals the rest.
  const shownTools = showAllTools ? TOOL_PRESETS : TOOL_PRESETS.filter((t) => COMMON_TOOLS.includes(t) || hasTool(t));
  const hiddenToolCount = TOOL_PRESETS.length - shownTools.length;
  const filledExtras = PROJECT_EXTRA_FIELDS.filter((f) => value.extraFields[f.key]?.trim()).length;

  return (
    <>
      {/* Team members */}
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-team`} className="text-xs font-semibold text-slate-700">
          Team Members <span className="font-normal text-slate-400">(Optional)</span>
        </label>
        {team.length > 0 && (
          <ul aria-label="Team members" className="flex flex-wrap gap-1.5">
            {team.map((p) => (
              <li key={p.email} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-100 pl-2.5 pr-1 py-0.5 text-xs text-accent">
                {p.name}
                <button
                  type="button"
                  onClick={() => set({ teamEmails: value.teamEmails.filter((e) => e !== p.email) })}
                  aria-label={`Remove ${p.name} from the team`}
                  className="rounded-full p-0.5 hover:bg-indigo-100"
                >
                  <X className="w-3 h-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <select
          id={`${idPrefix}-team`}
          value=""
          onChange={(e) => e.target.value && set({ teamEmails: [...value.teamEmails, e.target.value] })}
          disabled={addable.length === 0}
          className={`${fieldClass} cursor-pointer`}
        >
          <option value="">{addable.length ? 'Add a team member…' : 'Everyone is already on the team'}</option>
          {addable.map((p) => (
            <option key={p.email} value={p.email}>
              {p.name} — {p.role}
            </option>
          ))}
        </select>
      </div>

      {/* Tools */}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-slate-700">
          Tools <span className="font-normal text-slate-400">(Optional)</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {shownTools.map((t) => {
            const on = hasTool(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTool(t)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  on ? 'bg-[#5851d8] border-[#5851d8] text-white' : 'bg-surface border-slate-200 text-slate-600 hover:border-[#5851d8]/50'
                }`}
              >
                {on ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                {t}
              </button>
            );
          })}
          {otherTools.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-[#5851d8] border border-[#5851d8] pl-2.5 pr-1 py-1 text-xs text-white">
              {t}
              <button type="button" onClick={() => toggleTool(t)} aria-label={`Remove ${t}`} className="rounded-full p-0.5 hover:bg-surface/20">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        {(hiddenToolCount > 0 || showAllTools) && (
          <button
            type="button"
            onClick={() => setShowAllTools((v) => !v)}
            aria-expanded={showAllTools}
            className="text-xs font-medium text-accent hover:underline"
          >
            {showAllTools ? 'Show fewer tools' : `Show all tools (${hiddenToolCount} more)`}
          </button>
        )}
        <div className="flex gap-2">
          <label htmlFor={`${idPrefix}-custom-tool`} className="sr-only">
            Add another tool
          </label>
          <input
            id={`${idPrefix}-custom-tool`}
            type="text"
            value={customTool}
            onChange={(e) => setCustomTool(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomTool();
              }
            }}
            placeholder="Add another tool (e.g. Jira)"
            className={fieldClass}
          />
          <button
            type="button"
            onClick={addCustomTool}
            disabled={!customTool.trim()}
            className="shrink-0 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </fieldset>

      {/* Optional fields: links, budget, audience... collapsed so the form stays short */}
      <details open={filledExtras > 0} className="group rounded-xl border border-slate-200 bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
          <span>
            More details <span className="font-normal text-slate-400">(Optional{filledExtras ? ` · ${filledExtras} filled` : ''})</span>
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 p-3.5">
          {PROJECT_EXTRA_FIELDS.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <label htmlFor={`${idPrefix}-x-${f.key}`} className="text-xs font-semibold text-slate-700">
                {f.label}
              </label>
              <input
                id={`${idPrefix}-x-${f.key}`}
                type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
                inputMode={f.type === 'number' ? 'numeric' : undefined}
                value={value.extraFields[f.key] ?? ''}
                onChange={(e) => set({ extraFields: { ...value.extraFields, [f.key]: e.target.value } })}
                // Links typed without "https://" (github.com/org/repo) are completed on leaving the field.
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (f.type === 'url' && v && !/^[a-z][a-z0-9+.-]*:/i.test(v)) {
                    set({ extraFields: { ...value.extraFields, [f.key]: `https://${v}` } });
                  }
                }}
                placeholder={f.placeholder}
                className={fieldClass}
              />
            </div>
          ))}
        </div>
      </details>
    </>
  );
}
