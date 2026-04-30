import { useState } from 'react';
import { Plus, Shield, ShieldCheck, Trash2, CheckCircle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { Incident } from '@/types';
import { format, differenceInDays } from 'date-fns';

export function IncidentsView() {
  const { incidents, openIncidentForm, updateIncident, deleteIncident, addToast } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'active' | 'resolved'>('all');

  const filtered = incidents.filter(i => {
    if (filter === 'active') return !i.is_resolved;
    if (filter === 'resolved') return i.is_resolved;
    return true;
  });

  const handleResolve = (incident: Incident) => {
    updateIncident(incident.incident_id, {
      is_resolved: true,
      resolution_notes: 'Resolved manually',
    });
    addToast({ type: 'success', message: `Incident ${incident.incident_id} resolved` });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-[#EAECEF]">Incidents</h2>
          <span className="text-xs text-[#8A8F98] bg-[#141517] px-2 py-1 border border-[#2C2E33]">
            {filtered.length} of {incidents.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-[#2C2E33]">
            {(['all', 'active', 'resolved'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs capitalize transition-colors ${
                  filter === f
                    ? 'bg-[#0D6EFD] text-white'
                    : 'text-[#8A8F98] hover:text-[#EAECEF]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <button
            onClick={openIncidentForm}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#DC3545] hover:bg-[#bb2d3b] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Incident
          </button>
        </div>
      </div>

      {/* Incidents List */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-[#5A5F68]">
          <Shield className="w-8 h-8 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No incidents found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(incident => (
            <IncidentCard
              key={incident.incident_id}
              incident={incident}
              onResolve={handleResolve}
              onDelete={deleteIncident}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function IncidentCard({
  incident,
  onResolve,
  onDelete,
}: {
  incident: Incident;
  onResolve: (i: Incident) => void;
  onDelete: (id: string) => void;
}) {
  const daysAgo = differenceInDays(new Date(), new Date(incident.start_date));

  return (
    <div className={`border p-4 space-y-3 ${
      incident.is_resolved
        ? 'border-[#2C2E33] bg-[#141517]/50 opacity-60'
        : 'border-[#DC3545]/30 bg-[#141517]'
    }`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          {incident.is_resolved ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          ) : (
            <Shield className="w-4 h-4 text-[#DC3545]" />
          )}
          <span className="font-mono text-xs text-[#0D6EFD]">{incident.incident_id}</span>
        </div>
        <span className={`text-[10px] font-medium uppercase px-2 py-0.5 border ${
          incident.is_resolved
            ? 'text-emerald-400 border-emerald-400/30'
            : 'text-[#DC3545] border-[#DC3545]/30'
        }`}>
          {incident.is_resolved ? 'Resolved' : 'Active'}
        </span>
      </div>

      <div>
        <div className="text-xs text-[#8A8F98] uppercase tracking-wider">
          {incident.incident_type.replace(/_/g, ' ')}
        </div>
        <p className="text-sm text-[#EAECEF] mt-1">{incident.description}</p>
      </div>

      {incident.affected_fabric_types.length > 0 && (
        <div className="flex gap-1">
          {incident.affected_fabric_types.map(f => (
            <span key={f} className="text-[10px] px-1.5 py-0.5 bg-[#1F2125] text-[#8A8F98] border border-[#2C2E33] capitalize">
              {f}
            </span>
          ))}
        </div>
      )}

      {incident.affected_color_bases.length > 0 && (
        <div className="flex gap-1">
          {incident.affected_color_bases.map(c => (
            <span key={c} className="text-[10px] px-1.5 py-0.5 bg-[#1F2125] text-[#8A8F98] border border-[#2C2E33] capitalize">
              {c}
            </span>
          ))}
        </div>
      )}

      <div className="text-xs text-[#5A5F68]">
        Started {daysAgo === 0 ? 'today' : `${daysAgo}d ago`}
        {incident.expected_resolution && (
          <span> · Expected: {format(new Date(incident.expected_resolution), 'MMM dd')}</span>
        )}
      </div>

      {incident.next_steps && (
        <div className="text-xs text-[#FFC107] bg-[#FFC107]/5 border border-[#FFC107]/20 px-2 py-1.5">
          {incident.next_steps}
        </div>
      )}

      {!incident.is_resolved && (
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => onResolve(incident)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs hover:bg-emerald-500/20 transition-colors"
          >
            <CheckCircle className="w-3 h-3" />
            Resolve
          </button>
          <button
            onClick={() => { if (confirm('Delete this incident?')) onDelete(incident.incident_id); }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1F2125] border border-[#2C2E33] text-[#8A8F98] text-xs hover:text-[#DC3545] hover:border-[#DC3545]/30 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
