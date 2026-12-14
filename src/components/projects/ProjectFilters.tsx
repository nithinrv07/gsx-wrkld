'use client';

import React from 'react';
import { Search, X, LayoutGrid, Table, RotateCcw } from 'lucide-react';
import { ProjectStatus, Department } from '@/types';
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS, DEPARTMENTS, DEPARTMENT_CONFIG } from '@/constants/projectConfig';
import { Button } from '@/components/ui';

export interface ProjectFiltersProps {
  search: string;
  onSearchChange: (search: string) => void;
  status: ProjectStatus | 'all';
  onStatusChange: (status: ProjectStatus | 'all') => void;
  department: Department | 'all';
  onDepartmentChange: (department: Department | 'all') => void;
  viewMode: 'cards' | 'table';
  onViewModeChange: (mode: 'cards' | 'table') => void;
  totalCount: number;
  filteredCount: number;
  /** While the list loads, say so instead of showing "0 of 0". */
  loading?: boolean;
}

const statusOptions: { label: string; value: ProjectStatus | 'all' }[] = [
  { label: 'All Statuses', value: 'all' },
  ...PROJECT_STATUSES.map((s) => ({ label: PROJECT_STATUS_LABELS[s], value: s })),
];

export const ProjectFilters: React.FC<ProjectFiltersProps> = ({
  search,
  onSearchChange,
  status,
  onStatusChange,
  department,
  onDepartmentChange,
  viewMode,
  onViewModeChange,
  totalCount,
  filteredCount,
  loading = false,
}) => {
  const isFiltered = search.trim().length > 0 || status !== 'all' || department !== 'all';

  const handleReset = () => {
    onSearchChange('');
    onStatusChange('all');
    onDepartmentChange('all');
  };

  return (
    <div className="flex flex-col gap-3.5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
      {/* Row 1: Search, Reset, and View Mode Toggle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-full sm:max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search projects"
            placeholder="Search by name, lead, team member or tool..."
            className="w-full pl-10 pr-9 py-2 text-sm bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-slate-900 placeholder-slate-400 rounded-xl border border-slate-200/90 focus:border-[#5851d8] focus:ring-2 focus:ring-[#5851d8]/15 transition-all outline-none"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* View Toggle & Reset Controls */}
        <div className="flex items-center gap-2 justify-end shrink-0">
          <label htmlFor="project-department-filter" className="sr-only">
            Department
          </label>
          <select
            id="project-department-filter"
            value={department}
            onChange={(e) => onDepartmentChange(e.target.value as Department | 'all')}
            className="h-9 rounded-xl border border-slate-200/90 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-[#5851d8] focus:ring-2 focus:ring-[#5851d8]/15 outline-none cursor-pointer"
          >
            <option value="all">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {DEPARTMENT_CONFIG[d].label}
              </option>
            ))}
          </select>
          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              className="text-slate-500 hover:text-slate-800"
            >
              Reset Filters
            </Button>
          )}

          {/* View Mode Toggle */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              aria-label="Card view"
              className={`p-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Table className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Status Filter Chips with wrapping & Result Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-400 font-medium text-xs mr-1 shrink-0">Status:</span>
          {statusOptions.map((opt) => {
            const isSelected = status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onStatusChange(opt.value)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#5851d8] text-white shadow-xs font-semibold'
                    : 'bg-slate-100/80 hover:bg-slate-200 text-slate-600 border border-slate-200/70'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-400 shrink-0 self-end sm:self-center" aria-live="polite">
          {loading ? (
            'Loading projects…'
          ) : (
            <>
              Showing <span className="font-semibold text-slate-700">{filteredCount}</span> of{' '}
              <span className="font-semibold text-slate-700">{totalCount}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
