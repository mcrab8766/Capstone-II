import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useAppStore, validateWhatsApp } from '@/lib/store';
import { ColorPicker } from './ColorPicker';
import type { ColorDetail, FabricType, InkThickness } from '@/types';
import { format, addDays } from 'date-fns';

const FABRIC_TYPES: FabricType[] = ['seragam', 'jarik'];
const INK_THICKNESSES: InkThickness[] = ['thin', 'normal', 'thick'];

interface OrderFormDialogProps {
  orderId?: string | null;
}

export function OrderFormDialog({ orderId }: OrderFormDialogProps) {
  const { orders, addOrder, updateOrder, closeOrderForm } = useAppStore();
  const existingOrder = orderId ? orders.find(o => o.order_id === orderId) : null;

  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [whatsappError, setWhatsappError] = useState('');
  const [fabricType, setFabricType] = useState<FabricType>('seragam');
  const [requiredMeters, setRequiredMeters] = useState(1000);
  const [colors, setColors] = useState<ColorDetail[]>([
    { name: 'blue', base_color: 'blue', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 3, hex: '#3366CC', rgb: [51, 102, 204] },
    { name: 'red', base_color: 'red', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 3, hex: '#CC3333', rgb: [204, 51, 51] },
  ]);
  const [inkThickness, setInkThickness] = useState<InkThickness>('normal');
  const [deadline, setDeadline] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [weatherSensitive, setWeatherSensitive] = useState(false);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load existing order data
  useEffect(() => {
    if (existingOrder) {
      setCustomerName(existingOrder.customer_name);
      setContactPerson(existingOrder.contact_person);
      setWhatsapp(existingOrder.whatsapp_number);
      setFabricType(existingOrder.fabric_type);
      setRequiredMeters(existingOrder.required_meters);
      setColors(existingOrder.colors.length > 0 ? existingOrder.colors : colors);
      setInkThickness(existingOrder.ink_thickness);
      setDeadline(existingOrder.deadline ? format(new Date(existingOrder.deadline), 'yyyy-MM-dd') : '');
      setIsUrgent(existingOrder.is_urgent);
      setWeatherSensitive(existingOrder.weather_sensitive);
      setNotes(existingOrder.notes);
    }
  }, [existingOrder]);

  // WhatsApp validation
  useEffect(() => {
    if (whatsapp) {
      const result = validateWhatsApp(whatsapp);
      setWhatsappError(result.error || '');
    } else {
      setWhatsappError('');
    }
  }, [whatsapp]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!customerName.trim()) {
      newErrors.customerName = 'Customer name is required';
    }
    if (requiredMeters <= 0) {
      newErrors.requiredMeters = 'Required meters must be greater than 0';
    }
    if (colors.length === 0) {
      newErrors.colors = 'At least one color is required';
    }
    if (!deadline) {
      newErrors.deadline = 'Deadline is required';
    } else {
      const deadlineDate = new Date(deadline);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (deadlineDate < today) {
        newErrors.deadline = 'Deadline cannot be in the past';
      }
    }
    if (whatsappError) {
      newErrors.whatsapp = whatsappError;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const whatsappResult = validateWhatsApp(whatsapp);
    const normalizedWhatsapp = whatsappResult.normalized;

    // Auto-calculate ink thickness from colors
    const totalDarkness = colors.reduce((s, c) => s + c.darkness_score, 0);
    const avgDarkness = colors.length ? totalDarkness / colors.length : 2;
    let autoInk: InkThickness = 'normal';
    if (avgDarkness >= 4) autoInk = 'thick';
    else if (avgDarkness <= 2) autoInk = 'thin';
    const finalInk = inkThickness !== 'normal' ? inkThickness : autoInk;

    const orderData = {
      customer_name: customerName.trim(),
      contact_person: contactPerson.trim(),
      whatsapp_number: normalizedWhatsapp,
      fabric_type: fabricType,
      required_meters: requiredMeters,
      meters_completed: 0,
      num_colors: colors.length,
      colors,
      ink_thickness: finalInk,
      deadline: new Date(deadline).toISOString(),
      is_urgent: isUrgent,
      weather_sensitive: weatherSensitive,
      notes: notes.trim(),
    };

    if (existingOrder) {
      updateOrder(existingOrder.order_id, orderData);
    } else {
      addOrder(orderData);
    }
    closeOrderForm();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end animate-fade-in">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={closeOrderForm}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg h-full overflow-y-auto bg-[#0A0B0D] border-l border-[#2C2E33] animate-slide-in-right">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#0A0B0D] border-b border-[#2C2E33]">
          <h2 className="text-lg font-semibold text-[#EAECEF]">
            {existingOrder ? `Edit Order ${existingOrder.order_id}` : 'New Order'}
          </h2>
          <button
            onClick={closeOrderForm}
            className="p-1.5 hover:bg-[#1F2125] rounded transition-colors"
          >
            <X className="w-5 h-5 text-[#8A8F98]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Customer Name */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Customer Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter customer name"
              className={`w-full ${errors.customerName ? 'border-red-500' : ''}`}
            />
            {errors.customerName && <p className="text-xs text-red-400 mt-1">{errors.customerName}</p>}
          </div>

          {/* Contact Person */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Contact Person</label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="Enter contact person name"
              className="w-full"
            />
          </div>

          {/* WhatsApp */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">WhatsApp Number</label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="08... or +62..."
              className={`w-full ${whatsappError ? 'border-red-500' : whatsapp && !whatsappError ? 'border-emerald-500' : ''}`}
            />
            {whatsappError && <p className="text-xs text-red-400 mt-1">{whatsappError}</p>}
            {whatsapp && !whatsappError && (
              <p className="text-xs text-emerald-400 mt-1">
                {validateWhatsApp(whatsapp).normalized}
              </p>
            )}
          </div>

          {/* Fabric Type */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Fabric Type <span className="text-red-400">*</span>
            </label>
            <select
              value={fabricType}
              onChange={(e) => setFabricType(e.target.value as FabricType)}
              className="w-full"
            >
              {FABRIC_TYPES.map(t => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </select>
          </div>

          {/* Required Meters */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Required Meters <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              step={100}
              value={requiredMeters}
              onChange={(e) => setRequiredMeters(Number(e.target.value))}
              className={`w-full ${errors.requiredMeters ? 'border-red-500' : ''}`}
            />
            {errors.requiredMeters && <p className="text-xs text-red-400 mt-1">{errors.requiredMeters}</p>}
          </div>

          {/* Colors */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Colors <span className="text-red-400">*</span>
            </label>
            <ColorPicker colors={colors} onChange={setColors} />
            {errors.colors && <p className="text-xs text-red-400 mt-1">{errors.colors}</p>}
          </div>

          {/* Ink Thickness */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Ink Thickness <span className="text-[#5A5F68] font-normal">(auto from colors)</span>
            </label>
            <select
              value={inkThickness}
              onChange={(e) => setInkThickness(e.target.value as InkThickness)}
              className="w-full"
            >
              {INK_THICKNESSES.map(t => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </select>
          </div>

          {/* Deadline */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">
              Deadline <span className="text-red-400">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                min={format(new Date(), 'yyyy-MM-dd')}
                className={`flex-1 ${errors.deadline ? 'border-red-500' : ''}`}
              />
              <button
                onClick={() => setDeadline(format(addDays(new Date(), 10), 'yyyy-MM-dd'))}
                className="px-3 py-2 bg-[#1F2125] border border-[#2C2E33] text-xs text-[#8A8F98] hover:text-[#EAECEF] hover:border-[#5A5F68] transition-colors whitespace-nowrap"
              >
                +10 Days
              </button>
            </div>
            {errors.deadline && <p className="text-xs text-red-400 mt-1">{errors.deadline}</p>}
          </div>

          {/* Checkboxes */}
          <div className="flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(e) => setIsUrgent(e.target.checked)}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[#EAECEF]">URGENT</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={weatherSensitive}
                onChange={(e) => setWeatherSensitive(e.target.checked)}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[#EAECEF]">Weather Sensitive</span>
            </label>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional notes..."
              rows={3}
              className="w-full resize-none"
            />
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              onClick={handleSubmit}
              className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors"
            >
              {existingOrder ? 'Save Changes' : 'Create Order'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
