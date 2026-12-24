import { useState } from 'react';
import { Copy, FolderOpen, Plus, Trash2 } from 'lucide-react';
import type {
  ConstructionTemplateId,
  FinishCode,
  HardwareItem,
  ProjectState,
} from '../types/hardware';
import {
  CONSTRUCTION_TEMPLATES,
  getTemplateById,
} from '../data/constructionTemplates';
import { FINISH_SHORT_LABELS } from '../data/hardwareCatalog';
import { compileSpecification, formatCurrencyRub } from '../utils/catalogLogic';

interface ProjectsViewProps {
  projects: ProjectState[];
  activeProjectId: string;
  catalog: HardwareItem[];
  onSelectProject: (id: string) => void;
  onCreateProject: (
    name: string,
    objectAddress: string,
    templateId: ConstructionTemplateId,
    glassThicknessMm: 6 | 8 | 10 | 12,
    finish: FinishCode,
  ) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function ProjectsView({
  projects,
  activeProjectId,
  catalog,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [templateId, setTemplateId] = useState<ConstructionTemplateId>('corner-90');
  const [thickness, setThickness] = useState<6 | 8 | 10 | 12>(8);
  const [finish, setFinish] = useState<FinishCode>('chrome');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Введите название нового проекта.');
      return;
    }
    setFormError(null);
    onCreateProject(trimmed, address.trim(), templateId, thickness, finish);
    setName('');
    setAddress('');
  };

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Сохранённые проекты и конструкции
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Ведите отдельные спецификации по каждому санузлу или объекту — привязки узлов сохраняются автоматически в браузере.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Saved Projects List */}
        <div className="lg:col-span-7 space-y-3">
          {projects.map((proj) => {
            const tpl = getTemplateById(proj.templateId);
            const spec = compileSpecification(proj, tpl, catalog);
            const isActive = proj.id === activeProjectId;

            return (
              <article
                key={proj.id}
                className={`bg-white border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{tpl.shortName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {proj.widthMm}×{proj.heightMm} мм
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      стекло {proj.glassThicknessMm} мм
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{FINISH_SHORT_LABELS[proj.defaultFinish]}</span>
                    {isActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1D4ED8]">Активный</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-base font-bold text-slate-900">{proj.name}</h2>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2">
                    <span>{proj.objectAddress || 'Адрес не указан'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {spec.totalPositions} поз. · {formatCurrencyRub(spec.totalCostRub)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectProject(proj.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {isActive ? 'Открыт' : 'Открыть'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Дублировать проект ${proj.name}`}
                    onClick={() => onDuplicateProject(proj.id)}
                    className="p-2 text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {projects.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Удалить проект ${proj.name}`}
                      onClick={() => onDeleteProject(proj.id)}
                      className="p-2 text-slate-500 border border-slate-200 hover:text-red-600 hover:border-red-200 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Create New Project Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 text-xs"
        >
          <div className="pb-2 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Новый проект душевой / перегородки
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Узлы конструкции будут автоматически укомплектованы базовой фурнитурой под выбранную толщину стекла.
            </p>
          </div>

          <div>
            <label htmlFor="new-proj-name" className="block font-medium text-slate-700 mb-1">
              Название проекта *
            </label>
            <input
              id="new-proj-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Трапеция 135° — Гостевой санузел"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="new-proj-addr" className="block font-medium text-slate-700 mb-1">
              Объект / Заказчик
            </label>
            <input
              id="new-proj-addr"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ЖК, корпус, квартира"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="new-proj-tpl" className="block font-medium text-slate-700 mb-1">
              Схема конструкции
            </label>
            <select
              id="new-proj-tpl"
              value={templateId}
              onChange={(e) =>
                setTemplateId(e.target.value as ConstructionTemplateId)
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              {CONSTRUCTION_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-proj-glass" className="block font-medium text-slate-700 mb-1">
                Толщина стекла
              </label>
              <select
                id="new-proj-glass"
                value={thickness}
                onChange={(e) =>
                  setThickness(Number(e.target.value) as 6 | 8 | 10 | 12)
                }
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg bg-white"
              >
                <option value={6}>6 мм</option>
                <option value={8}>8 мм</option>
                <option value={10}>10 мм</option>
                <option value={12}>12 мм</option>
              </select>
            </div>

            <div>
              <label htmlFor="new-proj-finish" className="block font-medium text-slate-700 mb-1">
                Покрытие фурнитуры
              </label>
              <select
                id="new-proj-finish"
                value={finish}
                onChange={(e) => setFinish(e.target.value as FinishCode)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(FINISH_SHORT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && (
            <p className="text-red-600 font-medium" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Создать проект с автоподбором
          </button>
        </form>
      </div>
    </section>
  );
}
