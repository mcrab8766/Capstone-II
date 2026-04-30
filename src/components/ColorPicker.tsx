import { useState, useCallback, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import type { ColorDetail } from '@/types';

interface ColorPickerProps {
  colors: ColorDetail[];
  onChange: (colors: ColorDetail[]) => void;
}

// Generate color name from HSV
function getColorName(h: number, s: number, v: number): string {
  if (v < 0.15) return 'black';
  if (v > 0.9 && s < 0.1) return 'white';
  if (s < 0.15) return v > 0.7 ? 'light_grey' : v > 0.4 ? 'grey' : 'dark_grey';

  const hueNames: [number, string][] = [
    [0.03, 'red'], [0.08, 'orange'], [0.14, 'yellow'],
    [0.22, 'lime'], [0.35, 'green'], [0.45, 'teal'],
    [0.55, 'cyan'], [0.65, 'blue'], [0.78, 'purple'],
    [0.88, 'magenta'], [0.95, 'pink'], [1.0, 'red'],
  ];

  let baseName = 'unknown';
  for (const [threshold, name] of hueNames) {
    if (h <= threshold) { baseName = name; break; }
  }

  const prefix = v >= 0.8 ? 'light_' : v <= 0.4 ? 'dark_' : '';
  return prefix + baseName;
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

function calculateDarkness(r: number, g: number, b: number): number {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance >= 0.85) return 1;
  if (luminance >= 0.65) return 2;
  if (luminance >= 0.45) return 3;
  if (luminance >= 0.25) return 4;
  return 5;
}

export function ColorPicker({ colors, onChange }: ColorPickerProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const addColor = () => {
    if (colors.length >= 10) return;
    const newColor: ColorDetail = {
      name: 'unnamed',
      base_color: 'grey',
      is_white_base: false,
      is_light_variant: false,
      mix_amount: 1.0,
      darkness_score: 2,
      hex: '#808080',
      rgb: [128, 128, 128],
    };
    onChange([...colors, newColor]);
    setActiveIndex(colors.length);
  };

  const removeColor = (index: number) => {
    const newColors = colors.filter((_, i) => i !== index);
    onChange(newColors);
    if (activeIndex === index) setActiveIndex(null);
  };

  const updateColor = (index: number, color: ColorDetail) => {
    const newColors = [...colors];
    newColors[index] = color;
    onChange(newColors);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {colors.map((color, i) => (
          <button
            key={i}
            onClick={() => setActiveIndex(activeIndex === i ? null : i)}
            className={`relative group w-10 h-10 border-2 transition-all duration-75 ${activeIndex === i ? 'border-[#0D6EFD] scale-110' : 'border-[#2C2E33] hover:border-[#5A5F68]'}`}
            style={{ backgroundColor: color.hex || '#808080' }}
            title={color.name}
          >
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#141517] border border-[#2C2E33] text-[9px] flex items-center justify-center text-[#8A8F98]">
              {color.darkness_score}
            </span>
            {colors.length > 1 && (
              <span
                onClick={(e) => { e.stopPropagation(); removeColor(i); }}
                className="absolute -top-1 -left-1 w-4 h-4 bg-red-500/80 text-white text-[9px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="w-3 h-3" />
              </span>
            )}
          </button>
        ))}
        {colors.length < 10 && (
          <button
            onClick={addColor}
            className="w-10 h-10 border-2 border-dashed border-[#2C2E33] hover:border-[#0D6EFD] text-[#5A5F68] hover:text-[#0D6EFD] flex items-center justify-center text-lg transition-colors"
          >
            +
          </button>
        )}
      </div>

      {activeIndex !== null && colors[activeIndex] && (
        <ColorEditor
          color={colors[activeIndex]}
          onChange={(c) => updateColor(activeIndex, c)}
        />
      )}
    </div>
  );
}

function ColorEditor({ color, onChange }: { color: ColorDetail; onChange: (c: ColorDetail) => void }) {
  const [hue, setHue] = useState(0.5);
  const [sat, setSat] = useState(0.5);
  const [val, setVal] = useState(0.8);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDragging = useRef(false);

  // Initialize from color
  useEffect(() => {
    if (color.rgb) {
      const [r, g, b] = color.rgb;
      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const d = max - min;
      let h = 0;
      const s = max === 0 ? 0 : d / max;
      const v = max;

      if (d !== 0) {
        if (max === r / 255) h = ((g / 255 - min) / d + (g / 255 < b / 255 ? 6 : 0)) / 6;
        else if (max === g / 255) h = ((b / 255 - min) / d + 2) / 6;
        else h = ((r / 255 - min) / d + 4) / 6;
      }
      setHue(h);
      setSat(s);
      setVal(v);
    }
  }, []);

  const updateFromHsv = useCallback((h: number, s: number, v: number) => {
    const [r, g, b] = hsvToRgb(h, s, v);
    const hex = rgbToHex(r, g, b);
    const name = getColorName(h, s, v);
    const darkness = calculateDarkness(r, g, b);
    const baseColor = name.split('_').pop() || 'grey';
    const isLight = darkness <= 2;
    const isWhite = v > 0.85 && s < 0.3;

    onChange({
      ...color,
      name,
      base_color: baseColor,
      is_white_base: isWhite,
      is_light_variant: isLight,
      darkness_score: darkness,
      hex,
      rgb: [r, g, b],
    });
  }, [color, onChange]);

  const handleHueChange = (h: number) => {
    setHue(h);
    updateFromHsv(h, sat, val);
  };

  const handleSatValChange = (s: number, v: number) => {
    setSat(s);
    setVal(v);
    updateFromHsv(hue, s, v);
  };

  // Draw saturation/value canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = x / w;
        const v = 1 - y / h;
        const [r, g, b] = hsvToRgb(hue, s, v);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [hue]);

  const handleCanvasInteraction = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    handleSatValChange(x, 1 - y);
  };

  return (
    <div className="border border-[#2C2E33] bg-[#141517] p-3 space-y-3">
      {/* Saturation/Value Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={200}
          height={120}
          className="w-full h-[120px] cursor-crosshair border border-[#2C2E33]"
          onMouseDown={(e) => { isDragging.current = true; handleCanvasInteraction(e); }}
          onMouseMove={(e) => { if (isDragging.current) handleCanvasInteraction(e); }}
          onMouseUp={() => { isDragging.current = false; }}
          onMouseLeave={() => { isDragging.current = false; }}
        />
        {/* Selector dot */}
        <div
          className="absolute w-3 h-3 border-2 border-white rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${sat * 100}%`,
            top: `${(1 - val) * 100}%`,
            boxShadow: '0 0 2px rgba(0,0,0,0.8)',
          }}
        />
      </div>

      {/* Hue Slider */}
      <div className="space-y-1">
        <label className="text-xs text-[#8A8F98]">Hue</label>
        <div className="relative h-6">
          <div
            className="absolute inset-0 rounded"
            style={{
              background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)',
            }}
          />
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={hue}
            onChange={(e) => handleHueChange(Number(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div
            className="absolute top-0 w-1.5 h-full bg-white border border-black pointer-events-none"
            style={{ left: `${hue * 100}%`, transform: 'translateX(-50%)' }}
          />
        </div>
      </div>

      {/* Preview */}
      <div className="flex items-center gap-3">
        <div
          className="w-12 h-12 border border-[#2C2E33]"
          style={{ backgroundColor: color.hex || '#808080' }}
        />
        <div className="text-xs space-y-0.5 text-[#8A8F98]">
          <div className="text-[#EAECEF] font-medium">{color.name?.replace(/_/g, ' ')}</div>
          <div>RGB: {color.rgb?.join(', ')}</div>
          <div>Darkness: {color.darkness_score}/5</div>
        </div>
      </div>
    </div>
  );
}
