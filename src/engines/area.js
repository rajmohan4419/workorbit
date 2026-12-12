// Exact international acre and foot definitions; Indian subdivisions derived from acre.
export const AREA_UNITS = Object.freeze({
  sqm:{label:'Square metres (m²)',factor:1},
  sqft:{label:'Square feet (ft²)',factor:0.09290304},
  sqyd:{label:'Square yards (yd²) / Gaj',factor:0.83612736},
  acre:{label:'Acres',factor:4046.8564224},
  hectare:{label:'Hectares',factor:10000},
  gunta:{label:'Guntas (40 per acre)',factor:4046.8564224/40},
  cent:{label:'Cents (100 per acre)',factor:4046.8564224/100},
  ground:{label:'Grounds (2,400 ft²)',factor:2400*0.09290304},
  kanal:{label:'Kanals (8 per acre convention)',factor:4046.8564224/8},
  marla:{label:'Marlas (272.25 ft² convention)',factor:272.25*0.09290304},
  bigha:{label:'Bigha (local definition)',factor:null},
  biswa:{label:'Biswa (local definition)',factor:null},
});
export function areaFactor(unit, localBighaSqft, biswaPerBigha) {
  if (unit==='bigha'||unit==='biswa') {
    const feet=Number(localBighaSqft), subdivisions=Number(biswaPerBigha);
    if (!Number.isFinite(feet)||feet<=0) return null;
    if (unit==='biswa'&&(!Number.isFinite(subdivisions)||subdivisions<=0)) return null;
    return feet*AREA_UNITS.sqft.factor/(unit==='biswa'?subdivisions:1);
  }
  return AREA_UNITS[unit]?.factor ?? null;
}
export function convertArea(value,from,to,localBighaSqft,biswaPerBigha) {
  const amount=Number(value), a=areaFactor(from,localBighaSqft,biswaPerBigha), b=areaFactor(to,localBighaSqft,biswaPerBigha);
  if(value==null||String(value).trim()===''||!Number.isFinite(amount)||amount<0||!a||!b) return null;
  const result=amount*(a/b);
  return Number.isFinite(result)?result:null;
}
