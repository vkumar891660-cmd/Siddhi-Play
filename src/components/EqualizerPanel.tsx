import { Sliders, RotateCcw } from 'lucide-react';
import type { EqualizerSettings } from '../types/music';
import { DEFAULT_EQ, EQ_PRESETS } from '../utils/storage';

interface EqualizerPanelProps {
  eq: EqualizerSettings;
  onChange: (next: EqualizerSettings) => void;
}

const BAND_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];

export function EqualizerPanel({ eq, onChange }: EqualizerPanelProps) {
  const selectPreset = (presetName: string) => {
    const preset = EQ_PRESETS[presetName];
    if (!preset) return;
    onChange({
      ...eq,
      enabled: true,
      preset: presetName,
      bands: [...preset.bands] as [number, number, number, number, number],
      bassBoost: preset.bassBoost,
      trebleBoost: preset.trebleBoost,
    });
  };

  const updateBand = (index: number, value: number) => {
    const nextBands = [...eq.bands] as [number, number, number, number, number];
    nextBands[index] = value;
    onChange({
      ...eq,
      enabled: true,
      preset: 'Custom',
      bands: nextBands,
    });
  };

  return (
    <div className="glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 dark:bg-blue-500/20 flex items-center justify-center text-blue-600 dark:text-sky-400">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold">Studio Equalizer</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              5-Band Web Audio DSP · Bass & Treble Shaping
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_EQ)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            title="Reset Equalizer"
            aria-label="Reset Equalizer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...eq, enabled: !eq.enabled })}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
              eq.enabled
                ? 'btn-3d-primary text-white'
                : 'btn-3d-glass text-slate-600 dark:text-slate-300'
            }`}
          >
            {eq.enabled ? 'EQ Active' : 'Bypassed'}
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {Object.keys(EQ_PRESETS).map((presetName) => (
          <button
            key={presetName}
            type="button"
            onClick={() => selectPreset(presetName)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              eq.preset === presetName && eq.enabled
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700/80'
            }`}
          >
            {presetName}
          </button>
        ))}
      </div>

      {/* 5-Band Sliders */}
      <div className="grid grid-cols-5 gap-2 sm:gap-4 pt-2">
        {BAND_LABELS.map((label, idx) => (
          <div key={label} className="flex flex-col items-center gap-2">
            <span className="font-mono-tabular text-xs text-sky-600 dark:text-sky-400 font-medium">
              {eq.bands[idx] > 0 ? `+${eq.bands[idx]}` : eq.bands[idx]} dB
            </span>
            <div className="h-32 flex items-center justify-center">
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eq.bands[idx]}
                onChange={(e) => updateBand(idx, Number(e.target.value))}
                aria-label={`${label} frequency gain`}
                className="siddhi-slider w-28 -rotate-90 bg-slate-300 dark:bg-slate-700 rounded-full"
              />
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Bass & Treble Boost */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70 dark:border-blue-400/15">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Bass Boost</span>
            <span className="font-mono-tabular text-sky-600 dark:text-sky-400">
              {eq.bassBoost > 0 ? `+${eq.bassBoost}` : eq.bassBoost} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={12}
            step={1}
            value={eq.bassBoost}
            onChange={(e) =>
              onChange({
                ...eq,
                enabled: true,
                preset: 'Custom',
                bassBoost: Number(e.target.value),
              })
            }
            aria-label="Bass Boost"
            className="siddhi-slider w-full bg-slate-300 dark:bg-slate-700 rounded-full"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Treble Clarity</span>
            <span className="font-mono-tabular text-sky-600 dark:text-sky-400">
              {eq.trebleBoost > 0 ? `+${eq.trebleBoost}` : eq.trebleBoost} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={12}
            step={1}
            value={eq.trebleBoost}
            onChange={(e) =>
              onChange({
                ...eq,
                enabled: true,
                preset: 'Custom',
                trebleBoost: Number(e.target.value),
              })
            }
            aria-label="Treble Clarity"
            className="siddhi-slider w-full bg-slate-300 dark:bg-slate-700 rounded-full"
          />
        </div>
      </div>
    </div>
  );
}
