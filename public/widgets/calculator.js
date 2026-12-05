// Standalone, local-only widget. No account, analytics, advertising or payment SDKs.
const definitions = {
  emi: {title:'Loan EMI calculator', fields:[['principal','Loan amount (₹)',2500000],['rate','Annual interest rate (%)',8.5],['years','Tenure (years)',20]], calculate:([p,r,y])=>{if(p<=0||r<0||r>100||y<1/12||y>50||!Number.isInteger(y*12))return null;const n=y*12,m=r/1200,e=m===0?p/n:p*m/-Math.expm1(-n*Math.log1p(m));return [['Monthly EMI (₹)',e],['Total interest (₹)',e*n-p],['Total repayment (₹)',e*n]];}},
  percentage:{title:'Percentage calculator',fields:[['amount','Original amount',100000],['rate','Percentage (%)',18]],calculate:([a,p])=>[['Percentage amount',a*p/100],['After increase',a+a*p/100],['After decrease',a-a*p/100]]},
  gst:{title:'GST calculator',fields:[['amount','Amount before GST (₹)',1000],['rate','GST rate (%)',18]],calculate:([a,p])=>a<0||p<0||p>100?null:[['GST amount (₹)',a*p/100],['Total including GST (₹)',a+a*p/100]]},
  'area-converter':{title:'Land area converter',fields:[['acres','Area in acres',1]],calculate:([a])=>a<0?null:[['Guntas',a*40],['Square feet',a*43560],['Square metres',a*4046.8564224],['Cents',a*100],['Hectares',a*0.40468564224]]},
  'temperature-converter':{title:'Temperature converter',fields:[['celsius','Celsius (°C)',25]],calculate:([c])=>c< -273.15?null:[['Fahrenheit (°F)',c*9/5+32],['Kelvin (K)',c+273.15],['Rankine (°R)',(c+273.15)*9/5],['Réaumur (°Ré)',c*4/5]]}
};
const root=document.getElementById('widget');
const params=new URLSearchParams(location.search);
const slug=params.get('tool');
const config=Object.hasOwn(definitions,slug)?definitions[slug]:null;
if(params.get('theme')==='dark')document.documentElement.dataset.theme='dark';
function node(tag,text,attrs={}){const el=document.createElement(tag);el.textContent=text;for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;}
if(!config){root.append(node('h1','Widget unavailable'),node('p','Choose a supported OrbitBoard calculator.'));}
else{
 document.title=config.title+' | OrbitBoard';
 root.append(node('h1',config.title));
 const fields=node('div','',{class:'fields'}),results=node('section','',{'aria-label':'Calculation results','aria-live':'polite',class:'results'});
 const inputs=config.fields.map(([id,label,value])=>{const l=node('label',label,{for:id});const input=node('input','',{id,type:'number',step:'any',value:String(value),inputmode:'decimal'});l.append(input);fields.append(l);return input;});
 const fmt=new Intl.NumberFormat('en-IN',{maximumFractionDigits:6});
 function update(){results.replaceChildren();const values=inputs.map(i=>i.value.trim()===''?NaN:Number(i.value));const rows=values.every(Number.isFinite)?config.calculate(values):null;if(!rows||!rows.every(([,n])=>Number.isFinite(n))){results.append(node('p','Enter valid values within the supported range.'));return;}for(const [label,value] of rows){const row=node('div','',{class:'result'});row.append(node('span',label),node('strong',fmt.format(value)));results.append(row);}}
 inputs.forEach(i=>i.addEventListener('input',update));root.append(fields,results);update();
 root.append(node('p',slug==='emi'?'Fixed-rate estimate; fees excluded.':slug==='gst'?'Enter the applicable GST rate; verify before invoicing.':slug==='area-converter'?'Traditional land units may vary locally.':'For informational use.',{class:'note'}));
}
