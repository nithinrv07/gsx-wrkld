'use client';

// Department, team, tools and department-specific fields: shared by the
// New Project and Edit Project dialogs so both look and behave the same.

import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import {
  DEPARTMENTS,
  DEPARTMENT_CONFIG,
  type Department,
} from '@/constants/projectConfig';
import { useProjectPeople, type ProjectPersonOption } from '@/constants/projectPeople';

const fieldClass =
  'w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#5851d8] focus:ring-2 focus:ring-[#5851d8]/15 outline-none transition-all';

export interface ProjectExtraFieldsValue {
  department: Department;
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
  const config = DEPARTMENT_CONFIG[value.department];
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
  const otherTools = value.tools.filter((t) => !config.toolPresets.some((p) => p.toLowerCase() === t.toLowerCase()));

  return (
    <>
      {/* Department */}
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-department`} className="text-xs font-semibold text-slate-700">
          Department
        </label>
        <select
          id={`${idPrefix}-department`}
          value={value.department}
          onChange={(e) => set({ department: e.target.value as Department })}
          className={`${fieldClass} cursor-pointer`}
        >
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {DEPARTMENT_CONFIG[d].label}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-400">Tool suggestions and optional fields below change with the department.</p>
      </div>

      {/* Team members */}
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-team`} className="text-xs font-semibold text-slate-700">
          Team Members <span className="font-normal text-slate-400">(Optional)</span>
        </label>
        {team.length > 0 && (
          <ul aria-label="Team members" className="flex flex-wrap gap-1.5">
            {team.map((p) => (
              <li key={p.email} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-100 pl-2.5 pr-1 py-0.5 text-xs text-[#5851d8]">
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
          {config.toolPresets.map((t) => {
            const on = hasTool(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTool(t)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  on ? 'bg-[#5851d8] border-[#5851d8] text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-[#5851d8]/50'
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
              <button type="button" onClick={() => toggleTool(t)} aria-label={`Remove ${t}`} className="rounded-full p-0.5 hover:bg-white/20">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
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

      {/* Department-specific optional fields */}
      {config.extraFields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {config.extraFields.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <label htmlFor={`${idPrefix}-x-${f.key}`} className="text-xs font-semibold text-slate-700">
                {f.label} <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id={`${idPrefix}-x-${f.key}`}
                type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
                inputMode={f.type === 'number' ? 'numeric' : undefined}
                value={value.extraFields[f.key] ?? ''}
                onChange={(e) => set({ extraFields: { ...value.extraFields, [f.key]: e.target.value } })}
                placeholder={f.placeholder}
                className={fieldClass}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
