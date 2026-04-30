import { X } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { WeatherCondition } from '@/types';

const WEATHER_OPTIONS: WeatherCondition[] = ['normal', 'cloudy', 'rainy'];

export function SettingsPanel() {
  const { settings, updateSettings, closeSettings } = useAppStore();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeSettings} />
      <div className="relative w-full max-w-lg bg-[#0A0B0D] border border-[#2C2E33] animate-slide-in-bottom max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2C2E33]">
          <h2 className="text-lg font-semibold text-[#EAECEF]">Settings</h2>
          <button onClick={closeSettings} className="p-1.5 hover:bg-[#1F2125] rounded transition-colors">
            <X className="w-5 h-5 text-[#8A8F98]" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Scheduling Mode */}
          <div className="border border-[#2C2E33] bg-[#141517] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#EAECEF]">Scheduling Mode</h3>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.testing_mode}
                onChange={(e) => updateSettings({ testing_mode: e.target.checked })}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <div>
                <div className="text-sm text-[#EAECEF]">Testing Mode</div>
                <div className="text-xs text-[#8A8F98]">Schedule starts TODAY instead of tomorrow</div>
              </div>
            </label>
          </div>

          {/* Weather Settings */}
          <div className="border border-[#2C2E33] bg-[#141517] p-4 space-y-4">
            <h3 className="text-sm font-semibold text-[#EAECEF]">Weather Settings</h3>

            <div>
              <label className="block text-xs font-medium text-[#8A8F98] mb-2">Manual Weather Override</label>
              <div className="flex gap-2">
                {WEATHER_OPTIONS.map(w => (
                  <button
                    key={w}
                    onClick={() => updateSettings({ weather_condition: w })}
                    className={`flex-1 py-2 text-sm capitalize border transition-colors ${
                      settings.weather_condition === w
                        ? 'border-[#0D6EFD] bg-[#0D6EFD]/10 text-[#0D6EFD]'
                        : 'border-[#2C2E33] text-[#8A8F98] hover:border-[#5A5F68]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">OpenWeatherMap API Key (optional)</label>
              <input
                type="password"
                value={settings.weather_api_key}
                onChange={(e) => updateSettings({ weather_api_key: e.target.value })}
                placeholder="Enter API key..."
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Location</label>
              <input
                type="text"
                value={settings.production_location}
                onChange={(e) => updateSettings({ production_location: e.target.value })}
                placeholder="Surakarta"
                className="w-full"
              />
            </div>

            <div className="text-xs text-[#5A5F68] space-y-1">
              <p>For Surakarta weather, use OpenWeatherMap API:</p>
              <p className="font-mono text-[10px]">https://api.openweathermap.org/data/2.5/weather?q=Surakarta,id&appid=YOUR_API_KEY</p>
              <p>Free tier: 1000 calls/day</p>
            </div>
          </div>

          {/* Scheduler Settings */}
          <div className="border border-[#2C2E33] bg-[#141517] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#EAECEF]">Scheduler Settings</h3>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allow_overtime}
                onChange={(e) => updateSettings({ allow_overtime: e.target.checked })}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[#EAECEF]">Allow Overtime</span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allow_kompor}
                onChange={(e) => updateSettings({ allow_kompor: e.target.checked })}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[#EAECEF]">Allow Kompor (backup heater)</span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.use_cpsat_solver}
                onChange={(e) => updateSettings({ use_cpsat_solver: e.target.checked })}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <div>
                <span className="text-sm text-[#EAECEF]">Use CP-SAT Solver</span>
                <span className="text-xs text-[#8A8F98] ml-2">(slower but more optimal)</span>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
