'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, ArrowUpRight, FolderKanban, Users } from 'lucide-react';
import { Project } from '@/types';
import { Card, CardContent, StatusBadge } from '@/components/ui';
import { DEPARTMENT_CONFIG } from '@/constants/projectConfig';
import { formatProjectDateRange } from '@/lib/projectFormat';

export interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  const dateRange = formatProjectDateRange(project.startDate, project.targetDate);
  const shownTools = project.tools.slice(0, 3);
  const moreTools = project.tools.length - shownTools.length;
  const teamSize = project.teamMembers.length + 1; // + lead

  return (
    <Link href={`/projects/${project.slug}`} className="block group h-full">
      <Card
        hoverable
        className="h-full flex flex-col justify-between transition-all duration-200 border-slate-200/90 group-hover:border-indigo-200"
      >
        <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-4">
          {/* Top Row: Icon + Status */}
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50/80 border border-indigo-100 flex items-center justify-center text-[#5851d8] group-hover:scale-105 transition-transform shrink-0">
              <FolderKanban className="w-5 h-5" />
            </div>
            <StatusBadge status={project.status} size="sm" />
          </div>

          {/* Project Title & Slug */}
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-1.5 justify-between">
              <h3 className="text-base font-semibold text-slate-900 group-hover:text-[#5851d8] transition-colors tracking-tight line-clamp-1">
                {project.name}
              </h3>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#5851d8] transition-colors shrink-0" />
            </div>
            <p className="text-xs text-slate-400 font-medium">
              <span className="font-mono">/{project.slug}</span>
              <span aria-hidden="true"> · </span>
              <span>{DEPARTMENT_CONFIG[project.department].label}</span>
            </p>
            {project.description && (
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed pt-1">
                {project.description}
              </p>
            )}
            {shownTools.length > 0 && (
              <ul aria-label="Tools" className="flex flex-wrap gap-1 pt-1">
                {shownTools.map((t) => (
                  <li key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {t}
                  </li>
                ))}
                {moreTools > 0 && (
                  <li className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">+{moreTools}</li>
                )}
              </ul>
            )}
            <p className="flex items-center gap-1 pt-1 text-[11px] font-medium text-slate-500" title="Start – end date">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {dateRange}
            </p>
          </div>

          {/* Meta Footer: Lead & team size */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 gap-2">
            {/* Project Lead */}
            <div className="flex items-center gap-2 min-w-0" title={`Lead: ${project.projectLead.name}`}>
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#5851d8] to-purple-400 text-white flex items-center justify-center font-semibold text-[10px] shrink-0">
                {project.projectLead.initials}
              </div>
              <span className="font-medium text-slate-700 truncate">
                {project.projectLead.name}
              </span>
            </div>

            <span className="flex items-center gap-1 text-slate-400 shrink-0 font-medium text-[11px]" title={`${teamSize} people on this project`}>
              <Users className="w-3.5 h-3.5" />
              {teamSize} {teamSize === 1 ? 'person' : 'people'}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
};
