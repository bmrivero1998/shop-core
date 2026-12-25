import React, { useState } from 'react';
import { CR_DIVISION, crPlaceFromPostalCode } from '../../utils/crDivision';
import type { useCheckout } from '../../hooks/useCheckout';

const LABEL = 'text-[10px] font-black text-gray-500 uppercase';
const FIELD = 'w-full p-3 min-h-[48px] bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-black transition font-medium disabled:opacity-50';

/**
 * Dirección de Costa Rica: Provincia → Cantón → Distrito y otras señas.
 * El código postal sale solo del distrito, así que no se pide.
 */
export const CrAddressFields: React.FC<{ checkout: ReturnType<typeof useCheckout> }> = ({ checkout }) => {
  const { customerData, selectCrDistrict, updateBillingAddressField } = checkout;
  const a = customerData.billing_address;
  // Si regresa del pago, se recupera lo que ya había elegido.
  const saved = crPlaceFromPostalCode(a.postal_code);
  const [provinceCode, setProvinceCode] = useState(saved?.province.code ?? '');
  const [cantonCode, setCantonCode] = useState(saved?.canton.code ?? '');
  const province = CR_DIVISION.find((p) => p.code === provinceCode);
  const canton = province?.cantons.find((c) => c.code === cantonCode);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1">
        <label htmlFor="cr-province" className={LABEL}>Provincia</label>
        <select id="cr-province" className={FIELD} autoComplete="address-level1" value={provinceCode}
          onChange={(e) => { setProvinceCode(e.target.value); setCantonCode(''); selectCrDistrict(''); }}>
          <option value="">Elige tu provincia</option>
          {CR_DIVISION.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="cr-canton" className={LABEL}>Cantón</label>
        <select id="cr-canton" className={FIELD} autoComplete="address-level2" value={cantonCode} disabled={!province}
          onChange={(e) => { setCantonCode(e.target.value); selectCrDistrict(''); }}>
          <option value="">{province ? 'Elige tu cantón' : 'Primero elige la provincia'}</option>
          {province?.cantons.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>
      <div className="space-y-1 md:col-span-2">
        <label htmlFor="cr-district" className={LABEL}>Distrito</label>
        <select id="cr-district" className={FIELD} autoComplete="address-level3" value={a.postal_code} disabled={!canton}
          aria-describedby="cr-postal" onChange={(e) => selectCrDistrict(e.target.value)}>
          <option value="">{canton ? 'Elige tu distrito' : 'Primero elige el cantón'}</option>
          {canton?.districts.map((d) => <option key={d.postalCode} value={d.postalCode}>{d.name}</option>)}
        </select>
        <p id="cr-postal" aria-live="polite" className="text-xs text-gray-500">{a.postal_code ? `Código postal: ${a.postal_code}` : ''}</p>
      </div>
      <div className="space-y-1 md:col-span-2">
        <label htmlFor="cr-street" className={LABEL}>Otras señas</label>
        <textarea id="cr-street" rows={3} maxLength={120} className={FIELD} autoComplete="street-address" value={a.street}
          onChange={(e) => updateBillingAddressField('street', e.target.value)}
          placeholder="Ej. 200 metros norte de la iglesia, casa blanca con portón negro" />
      </div>
    </div>
  );
};
