'use client';

import React from 'react';
import { Calendar, Building2, FileText, Users, Wrench, ExternalLink, ListChecks } from 'lucide-react';
import { Project } from '@/types';
import { Card, CardHeader, CardTitle, CardContent, StatusBadge } from '@/components/ui';
import { DEPARTMENT_CONFIG } from '@/constants/projectConfig';
import { formatProjectDateRange } from '@/lib/projectFormat';

export interface ProjectDetailsCardProps {
  project: Project;
}

export const ProjectDetailsCard: React.FC<ProjectDetailsCardProps> = ({ project }) => {
  const dateRange = formatProjectDateRange(project.startDate, project.targetDate);
  const department = DEPARTMENT_CONFIG[project.department];
  const extraFieldRows = department.extraFields.filter((f) => project.extraFields[f.key]);

  const timelineNote = React.useMemo(() => {
    if (project.status === 'completed') return 'Finished';
    if (project.status === 'cancelled') return 'Cancelled';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(project.targetDate);
    if (!m) return null;
    const end = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((end.getTime() - today.getTime()) / 86_400_000);
    if (diffDays < 0) return `${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'} overdue`;
    if (diffDays === 0) return 'Due today';
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} remaining`;
  }, [project.status, project.targetDate]);

  return (
    <Card className="border-slate-200/90 shadow-xs">
      <CardHeader className="pb-3 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900">
            Project Overview & Metadata
          </CardTitle>
          <StatusBadge status={project.status} size="sm" />
        </div>
      </CardHeader>
      <CardContent className="p-5 sm:p-6 space-y-6">
        {/* Description */}
        {project.description && (
          <div className="space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Scope & Objectives
            </span>
            <p className="text-sm text-slate-600 leading-relaxed bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
              {project.description}
            </p>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Project Lead */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#5851d8] to-purple-400 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
              {project.projectLead.initials}
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
                Project Lead
              </span>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {project.projectLead.name}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {project.projectLead.email}
              </p>
            </div>
          </div>

          {/* Timeline */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Timeline</span>
              <p className="text-sm font-semibold text-slate-900 leading-snug">{dateRange}</p>
              {timelineNote && <p className="text-xs text-slate-500 font-medium">{timelineNote}</p>}
            </div>
          </div>

          {/* Department */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-[#5851d8] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Department</span>
              <p className="text-sm font-semibold text-slate-900 truncate">{department.label}</p>
              <p className="text-xs text-slate-400 truncate font-mono">/{project.slug}</p>
            </div>
          </div>
        </div>

        {/* Team */}
        <section aria-labelledby="project-team-title" className="space-y-2">
          <h3 id="project-team-title" className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Team ({project.teamMembers.length + 1})
          </h3>
          <ul className="flex flex-wrap gap-2">
            {[{ ...project.projectLead, isLead: true }, ...project.teamMembers.map((m) => ({ ...m, isLead: false }))].map((m) => (
              <li key={m.email} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs">
                <span className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#5851d8] to-purple-400 text-white flex items-center justify-center font-semibold text-[10px]">
                  {m.initials}
                </span>
                <span className="font-medium text-slate-800">{m.name}</span>
                {m.isLead && <span className="text-[10px] font-semibold text-[#5851d8]">Lead</span>}
              </li>
            ))}
          </ul>
        </section>

        {/* Tools */}
        <section aria-labelledby="project-tools-title" className="space-y-2">
          <h3 id="project-tools-title" className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5" /> Tools
          </h3>
          {project.tools.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {project.tools.map((t) => (
                <li key={t} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {t}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No tools added yet.</p>
          )}
        </section>

        {/* Department-specific details */}
        {extraFieldRows.length > 0 && (
          <section aria-labelledby="project-details-title" className="space-y-2">
            <h3 id="project-details-title" className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <ListChecks className="w-3.5 h-3.5" /> {department.label} details
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {extraFieldRows.map((f) => {
                const value = project.extraFields[f.key];
                const isLink = f.type === 'url' && /^https?:\/\//i.test(value);
                return (
                  <div key={f.key} className="min-w-0">
                    <dt className="text-xs text-slate-500">{f.label}</dt>
                    <dd className="truncate font-medium text-slate-900">
                      {isLink ? (
                        <a href={value} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#5851d8] hover:underline">
                          {value.replace(/^https?:\/\//i, '')}
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        )}
      </CardContent>
    </Card>
  );
};
