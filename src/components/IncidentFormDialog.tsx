import { useState } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { IncidentType, FabricType } from '@/types';
import { format, addDays } from 'date-fns';

const INCIDENT_TYPES: IncidentType[] = ['screen_broken', 'supplier_delay', 'equipment_failure', 'power_outage', 'weather_severe', 'staff_shortage', 'other'];
const COLOR_BASES = ['red', 'blue', 'green', 'yellow', 'purple', 'grey', 'brown'];

export function IncidentFormDialog() {
  const { addIncident, closeIncidentForm } = useAppStore();

  const [type, setType] = useState<IncidentType>('screen_broken');
  const [description, setDescription] = useState('');
  const [affectedFabrics, setAffectedFabrics] = useState<FabricType[]>([]);
  const [affectedColors, setAffectedColors] = useState<string[]>([]);
  const [resolutionDate, setResolutionDate] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!description.trim()) e.description = 'Description is required';
    if (!nextSteps.trim()) e.nextSteps = 'Next steps are required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    addIncident({
      incident_type: type,
      description: description.trim(),
      affected_fabric_types: affectedFabrics,
      affected_color_bases: affectedColors,
      start_date: new Date().toISOString(),
      expected_resolution: resolutionDate ? new Date(resolutionDate).toISOString() : null,
      is_resolved: false,
      resolution_notes: '',
      next_steps: nextSteps.trim(),
    });
    closeIncidentForm();
  };

  const toggleFabric = (f: FabricType) => {
    setAffectedFabrics(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);
  };

  const toggleColor = (c: string) => {
    setAffectedColors(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeIncidentForm} />
      <div className="relative w-full max-w-md bg-[#0A0B0D] border border-[#2C2E33] animate-slide-in-bottom max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2C2E33]">
          <h2 className="text-lg font-semibold text-[#EAECEF]">Add Production Incident</h2>
          <button onClick={closeIncidentForm} className="p-1.5 hover:bg-[#1F2125] rounded transition-colors">
            <X className="w-5 h-5 text-[#8A8F98]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Type */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Incident Type <span className="text-red-400">*</span></label>
            <select value={type} onChange={(e) => setType(e.target.value as IncidentType)} className="w-full">
              {INCIDENT_TYPES.map(t => (
                <option key={t} value={t}>{t.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Description <span className="text-red-400">*</span></label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the incident..."
              rows={3}
              className={`w-full resize-none ${errors.description ? 'border-red-500' : ''}`}
            />
            {errors.description && <p className="text-xs text-red-400 mt-1">{errors.description}</p>}
          </div>

          {/* Affected Fabric Types */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-2">Affected Fabric Types</label>
            <div className="flex gap-3">
              {(['seragam', 'jarik'] as FabricType[]).map(f => (
                <label key={f} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={affectedFabrics.includes(f)}
                    onChange={() => toggleFabric(f)}
                    className="w-4 h-4 accent-[#0D6EFD]"
                  />
                  <span className="text-sm text-[#EAECEF] capitalize">{f}</span>
                </label>
              ))}
            </div>
            <p className="text-[10px] text-[#5A5F68] mt-1">Leave unchecked to affect all fabric types</p>
          </div>

          {/* Affected Color Bases */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-2">Affected Color Bases</label>
            <div className="flex flex-wrap gap-3">
              {COLOR_BASES.map(c => (
                <label key={c} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={affectedColors.includes(c)}
                    onChange={() => toggleColor(c)}
                    className="w-4 h-4 accent-[#0D6EFD]"
                  />
                  <span className="text-sm text-[#EAECEF] capitalize">{c}</span>
                </label>
              ))}
            </div>
            <p className="text-[10px] text-[#5A5F68] mt-1">Leave unchecked to affect all colors</p>
          </div>

          {/* Expected Resolution */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Expected Resolution Date</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={resolutionDate}
                onChange={(e) => setResolutionDate(e.target.value)}
                min={format(new Date(), 'yyyy-MM-dd')}
                className="flex-1"
              />
              <button
                onClick={() => setResolutionDate(format(addDays(new Date(), 3), 'yyyy-MM-dd'))}
                className="px-3 py-2 bg-[#1F2125] border border-[#2C2E33] text-xs text-[#8A8F98] hover:text-[#EAECEF] transition-colors"
              >
                +3 Days
              </button>
            </div>
          </div>

          {/* Next Steps */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Next Steps <span className="text-red-400">*</span></label>
            <textarea
              value={nextSteps}
              onChange={(e) => setNextSteps(e.target.value)}
              placeholder="What needs to be done..."
              rows={2}
              className={`w-full resize-none ${errors.nextSteps ? 'border-red-500' : ''}`}
            />
            {errors.nextSteps && <p className="text-xs text-red-400 mt-1">{errors.nextSteps}</p>}
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            className="w-full py-2.5 bg-[#DC3545] hover:bg-[#bb2d3b] text-white font-medium text-sm transition-colors"
          >
            Add Incident
          </button>
        </div>
      </div>
    </div>
  );
}
